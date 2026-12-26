//! EMS-004 ORD-0007, the answers of 2026-12-26 (INTAKE-PIN-SELECTOR.md §9):
//! the id a command carries (PY-1 a), the limit of a PIN (PY-2 a) and the
//! `ref` the package writes (PY-3 a), held to the answers and not to an
//! implementation, since the JS has none of the three.

use glyph_envelope::{AstOpts, to_ast};
use glyph_inverse::{from_ast, from_xml};
use glyph_parse::{Opts, parse};
use glyph_stores::Context;
use glyph_xml::to_xml;

fn opts() -> Opts<'static> {
    Opts::new(Context::repository())
}
fn xml(src: &str) -> String {
    to_xml(src, &opts(), false).unwrap_or_else(|_| panic!("{src}"))
}
fn codes(src: &str) -> Vec<String> {
    let p = parse(src, &opts()).unwrap_or_else(|_| panic!("{src}"));
    p.gaps.into_iter().map(|g| g.code).collect()
}
fn holds(src: &str, want: &[&str]) {
    let x = xml(src);
    for w in want {
        assert!(x.contains(w), "{src}: no {w} in\n{x}");
    }
}
/// The source comes back the same from the package and from the envelope.
fn comes_back(src: &str) {
    let x = xml(src);
    let back = from_xml(&x).expect("the way back");
    assert_eq!(back.src, src, "from the XML:\n{x}");
    assert_eq!(xml(&back.src), x, "{src}");
    let env = to_ast(src, &opts(), &AstOpts::default()).expect("the envelope");
    assert_eq!(from_ast(&env).src, src, "from the envelope");
}

#[test]
fn a_mark_after_the_name_is_the_id() {
    holds("[rev#core'x']", &["<review id=\"core\">"]);
    assert_eq!(codes("[rev#core'x']"), Vec::<String>::new());
    for src in [
        "[rev#core'x']",
        "[block#b'one'[rev#a_1'x']]",
        "[rev#core'x'][pin#p-rev'core']",
        "[nt#n'x'],[nt#m'y']",
        "[ph#h-who`which?`]",
    ] {
        comes_back(src);
    }
}

#[test]
fn a_hash_that_is_no_id_stays_prose() {
    for src in ["[rev #core'x']", "[rev#3'x']", "[rev'x'#core]", "#core"] {
        assert!(!xml(src).contains(" id="), "{src}");
        assert!(xml(src).contains("<off>"), "{src}");
    }
}

#[test]
fn a_pin_names_an_id() {
    /* the element itself, where it is of the type, and the last inside it */
    holds(
        "[rev#core'x'][rev'y'][pin-rev'core']",
        &["<pin type=\"rev\" ref=\"core\">"],
    );
    holds(
        "[block#b'one'[rev#r'x']][rev'y'][pin-rev'b']",
        &["<pin type=\"rev\" ref=\"r\">"],
    );
    /* the chain after the id is a chain */
    holds("[pin#p-rev]", &["<pin id=\"p\" type=\"rev\">"]);
}

#[test]
fn a_name_is_given_once() {
    for src in [
        "[rev#a'x'][nt#a'y']",
        "[rev#a'x'][sum'a'[ctx'y']]",
        "[sum'a'[ctx'y']][rev#a'x']",
    ] {
        assert_eq!(codes(src), ["DuplicateBinding"], "{src}");
    }
    assert_eq!(codes("[sum#a'a'[ctx'y']]"), Vec::<String>::new());
}

#[test]
fn a_limit_is_the_last_block_or_section() {
    let two = "[block'a'[rev#r1'x'][rev#r2'y']][block'b'[rev#r3'z']][rev#r4'w']";
    for (src, want) in [
        (format!("{two}[pin-rev[block]]"), "r3"),
        (
            format!("[section's'{two}][rev#r5'v'][pin-rev[section]]"),
            "r4",
        ),
        ("[block'a'[rev#r1'x'][pin-rev[block]]]".into(), "r1"),
        (
            "[section's'[block#k'a'[nt'x']]][pin-block[section]]".into(),
            "k",
        ),
    ] {
        assert_eq!(codes(&src), Vec::<String>::new(), "{src}");
        let word = if src.ends_with("[section]]") {
            "section"
        } else {
            "block"
        };
        holds(&src, &[&format!(" within=\"{word}\" ref=\"{want}\"/>")]);
        comes_back(&src);
    }
}

#[test]
fn a_limit_that_holds_none_of_the_type_asks() {
    for src in [
        "[rev'x'][pin-rev[block]]",
        "[rev'x'][block'a'[nt'y']][pin-rev[block]]",
    ] {
        assert_eq!(codes(src), ["PinMatchesNothing"], "{src}");
        holds(src, &["<needs>the rev it pins</needs>"]);
    }
    /* a block with no name anywhere else is still refused */
    for src in [
        "[rev'x'][pin-if'ok'[block]]",
        "[rev#a'x'][pin-rev'a'[block]]",
        "[block]",
    ] {
        assert!(codes(src).contains(&"MissingStructName".into()), "{src}");
    }
}

#[test]
fn a_pin_refers_to_what_it_pins() {
    holds(
        "[rev'a'][rev'b'][pin-rev]",
        &[
            "<review id=\"rev-02\">",
            "<pin type=\"rev\" ref=\"rev-02\"/>",
        ],
    );
    /* none before it: every one of the package */
    holds("[pin-rev][rev'a'][rev'b']", &["ref=\"rev-01 rev-02\""]);
    /* a chain refers to each of its types */
    holds("[fmt[rev'x']][pin-rev,fmt]", &["ref=\"rev-01 fmt-01\""]);
    /* a name is enough, and one with a space is no reference */
    holds(
        "[block'one'[nt'x']][pin-block]",
        &["<block name=\"one\" binds=\"one\">", "ref=\"one\""],
    );
    holds(
        "[block'one two'[nt'x']][pin-block]",
        &[
            "<block id=\"block-01\" name=\"one two\">",
            "ref=\"block-01\"",
        ],
    );
    /* a link of a chain and a hole carry it too */
    holds("[nt-rev'x'][pin-rev]", &["<review id=\"rev-01\"/>"]);
    holds("[ph-who][pin-ph]", &["<needs id=\"ph-01\" slot=\"who\">"]);
    for src in [
        "[rev'a'][rev'b'][pin-rev]",
        "[pin-rev][rev'a'][rev'b']",
        "[nt-rev'x'][pin-rev]",
        "[block'one two'[nt'x']][pin-block]",
    ] {
        comes_back(src);
    }
}

#[test]
fn only_a_source_with_a_resolved_pin_moves() {
    for src in [
        "[rev'a']",
        "[rev'a'][pin-fmt]",
        "[rev'a'][pin-if'ok'[nt'x']]",
    ] {
        let x = xml(src);
        assert!(!x.contains(" id=") && !x.contains(" ref="), "{x}");
    }
}
