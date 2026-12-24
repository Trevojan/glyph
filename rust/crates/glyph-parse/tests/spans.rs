//! EMS-004 ORD-0008 and ORD-0009: a span on every diagnostic, the Rust only
//! (EX-1 b). One source a code, each one the parse oracle raises it on, and
//! the span each one points at: the token for T, the node for N, the second of
//! two nodes for R, the call for P and for a body, the line for L, the culprit
//! for D, and from the `[off]` to the end for an `[off]` left open.

use glyph_parse::*;
use glyph_stores::Context;
use glyph_util::tree::{IN_BODY, SPANNED_R_P_L_D, SPANNED_T_N};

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
    ("[pin]", "PinWithoutForm", "[pin"),
    ("[nt'a'][pin-rev'nope']", "PinMatchesNothing", "[pin"),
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

/// R, P, L and D (EMS-004 ORD-0009): the code, or a member of the family, and
/// which occurrence of the text the span holds, counted from 0.
const REST: &[(&str, &str, &str, usize)] = &[
    // R: the second node, in the order the source writes the two (D2 a)
    ("[alw][nev]", "Rule:alw-nev", "[nev", 0),
    ("[opt'x'][ins'x']", "Rule:ins-opt", "[ins", 0),
    ("[pos[ngt]]", "Rule:pos-ngt", "[ngt", 0),
    ("[ngt[pos]]", "Rule:pos-ngt", "[pos", 0),
    (
        "[crit'x'][elab'x']",
        "Rule:elab-before-thinking",
        "[elab",
        0,
    ),
    ("[nt'a'][hyp]", "Rule:hyp-needs-subject", "[hyp", 0),
    // P: the call, and the second definition
    ("[nt'a'][--t=[--t]][--t]", "TemplateCycle", "[--t", 1),
    (
        "[nt'a'][--reinforce[ctx]'b']",
        "TemplateParamNotLiteral",
        "[--reinforce",
        0,
    ),
    (
        "[--reinforce'a''b'[ph-zzz'v']]",
        "TemplateUnknownParam",
        "[--reinforce",
        0,
    ),
    (
        "[--t=[ctx'x']][--t=[ctx'y']][--t]",
        "TemplateDefinedTwice",
        "[--t=",
        1,
    ),
    (
        "[nt'a'][--loop'x','y','z'[gen'x']]",
        "TemplateConstraint:no-coarsen",
        "[--loop",
        0,
    ),
    // L: the line, trimmed, past an accent, a CRLF and a named fence
    (
        "[logic'ação']\r\né = 1\r\n  b = a + 1  \r\nd = c\r\n[/logic]",
        "UndefinedVariable",
        "b = a + 1",
        0,
    ),
    (
        "[logic]\na = 1\n  ? a\n[/logic]",
        "MissingConsequent",
        "? a",
        0,
    ),
    (
        "[logic]\nx = 1\ny = x < 5\n[/logic]",
        "CapFloorNotice",
        "y = x < 5",
        0,
    ),
    ("[logic]\na = 1\n!\n[/logic]", "EmptyLogicLine", "!", 0),
    (
        "[logic]\na = 1\na = 1\n[/logic]",
        "DuplicateBinding",
        "a = 1",
        1,
    ),
    // a name two results take: the second literal
    (
        "[sum'n'[ctx'a']][crit'n'[ctx'b']]",
        "DuplicateBinding",
        "'n'",
        1,
    ),
    // D: the literal to where it ends, the outermost opener, the deepest node
    ("[ctx`x y] [sum]", "TruncatedLiteral", "`x y", 0),
    ("[ctx`x y", "UnterminatedLiteral", "`x y", 0),
    ("[ctx'x y", "UnterminatedLiteral", "'x y", 0),
    (
        "[nt'a'][rev[sum[ctx[sum[ctx[sum[ctx[sum[ctx;",
        "MassAutoClose",
        "[rev",
        0,
    ),
    (
        "[ctx[sum[ctx[sum[ctx[sum[ctx[sum[ctx[sum[rev",
        "DeepNesting",
        "[rev",
        0,
    ),
];

#[test]
fn every_code_of_r_p_l_and_d_points_at_what_raised_it() {
    let ctx = Context::repository();
    let mut seen: Vec<&str> = Vec::new();
    for &(src, code, want, nth) in REST {
        let p = parse(src, &Opts::new(ctx)).unwrap_or_else(|e| panic!("{src}: {e:?}"));
        let g = p
            .gaps
            .iter()
            .find(|g| g.code == code)
            .unwrap_or_else(|| panic!("{src}: no {code} in {:?}", p.gaps));
        let at = g.at.unwrap_or_else(|| panic!("{src}: {code} has no span"));
        assert_eq!(slice(src, at), want, "{src}: the span of {code}");
        let byte = src
            .match_indices(want)
            .nth(nth)
            .unwrap_or_else(|| panic!("{src}: no {want} number {nth}"))
            .0;
        assert_eq!(
            at.0,
            src[..byte].encode_utf16().count(),
            "{src}: {code} points at another {want}"
        );
        seen.push(match code.split_once(':') {
            Some((family, _)) => &code[..=family.len()],
            None => code,
        });
    }
    let mut all: Vec<&str> = SPANNED_R_P_L_D.to_vec();
    all.sort_unstable();
    seen.sort_unstable();
    seen.dedup();
    assert_eq!(seen, all, "a probe for every code of R, P, L and D");
}

/// What a body raises points at the call whatever its code, one the JS gives
/// a span of its own included, and through a call inside the body.
#[test]
fn a_body_of_a_body_points_at_the_call_the_author_wrote() {
    let templates = glyph_json::parse(
        r#"{"outer":{"gloss":"Calls another.","params":[],"body":"[nt'some text first'][--inner]"},
            "inner":{"gloss":"A slash in a chain, a pair and a cut literal.","params":[],"body":"[in-rwk/ctx][alw][nev][ctx`cut]"}}"#,
    )
    .expect("the probe templates");
    let repo = Context::repository();
    let ctx = Context::shared(
        Some(std::sync::Arc::new(templates)),
        repo.rules.clone(),
        None,
    );
    let src = "[nt'x'] [--outer]";
    let p = parse(src, &Opts::new(&ctx)).unwrap_or_else(|e| panic!("{src}: {e:?}"));
    for code in ["SlashInChain", "TruncatedLiteral", "Rule:alw-nev"] {
        let g = p
            .gaps
            .iter()
            .find(|g| g.code == code)
            .unwrap_or_else(|| panic!("{src}: no {code} in {:?}", p.gaps));
        assert_eq!(g.msg.starts_with(IN_BODY), !code.starts_with("Rule:"));
        let at = g.at.unwrap_or_else(|| panic!("{src}: {code} has no span"));
        assert_eq!(slice(src, at), "[--outer", "{src}: the span of {code}");
    }
}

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
