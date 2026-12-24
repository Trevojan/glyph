//! EMS-004 ORD-0007: what each PIN pins, held to the Regent's answers and not
//! to an implementation, since the JS has no match (INTAKE-PIN-SELECTOR.md §3).

use glyph_parse::pins::pins;
use glyph_parse::*;
use glyph_stores::Context;

fn read(src: &str) -> Parse {
    let ctx = Context::new(None, None, None);
    let mut o = Opts::new(&ctx);
    o.en = true;
    parse(src, &o).unwrap_or_else(|_| panic!("{src} parses"))
}

/// The matches of the PIN at `n`: each type, and where each match opens.
fn matched(src: &str, n: usize) -> Vec<(String, Vec<usize>)> {
    let p = read(src);
    let all = pins(&p.tree);
    all[n]
        .types
        .iter()
        .map(|(t, m)| {
            let at = m.iter().map(|&id| p.tree.source_at(id).expect("a span").0);
            (t.clone(), at.collect())
        })
        .collect()
}

fn one(src: &str, want: &[&str]) {
    let got = matched(src, 0);
    let mut starts: Vec<usize> = got[0].1.clone();
    starts.sort();
    let expect: Vec<usize> = want
        .iter()
        .map(|w| src.find(w).unwrap_or_else(|| panic!("{w} in {src}")))
        .collect();
    assert_eq!(starts, expect, "{src}");
}

fn codes(src: &str) -> Vec<String> {
    let p = read(src);
    p.gaps
        .iter()
        .filter(|g| g.code.starts_with("Pin"))
        .map(|g| g.code.clone())
        .collect()
}

#[test]
fn a_type_pins_the_last_before_it() {
    // PS-2 a
    one("[rev'a'][rev'b'][pin-rev][rev'c']", &["[rev'b'"]);
    one("[rev'a'[pin-rev]]", &["[rev'a'"]);
    // PS-2, c before the type is cast
    one("[pin-rev][rev'a'][rev'b']", &["[rev'a'", "[rev'b'"]);
}

#[test]
fn a_literal_pins_inside_what_it_names() {
    // PS-1 c and PS-4 a: the last inside the part, whatever stands closer
    let src = "[block'b'[part'core'[rev'x'][rev'y']][part'side'[rev'z']][pin-rev'core']]";
    one(src, &["[rev'y'"]);
    // a name bound after the PIN, as a reference resolves
    one(
        "[block'b'[pin-rev'core'][part'core'[rev'x']]]",
        &["[rev'x'"],
    );
    // the element itself, when it is the type and bears the name
    one("[sum'n'[ctx'a']][pin-sum'n']", &["[sum'n'"]);
}

#[test]
fn a_named_level_is_called_from_outside_its_part() {
    // PX-1 a: the placeholder is callable, a literal level is not (PS-6)
    let src = "[block'b'[part'h0',[ph-h1],[rev'x']][rev'y'][pin-rev'h1']]";
    one(src, &["[rev'x'"]);
    let lit = "[block'b'[part'h0','h1',[rev'x']][pin-rev'h1']]";
    assert_eq!(codes(lit), ["PinMatchesNothing"]);
}

#[test]
fn a_chain_pins_each_of_its_types() {
    // PS-5 b
    let src = "[fmt[rev'x']][pin-rev,fmt]";
    assert_eq!(
        matched(src, 0),
        [
            ("rev".to_string(), vec![src.find("[rev'x'").unwrap()]),
            ("fmt".to_string(), vec![0])
        ]
    );
    assert_eq!(codes("[rev'x'][pin-rev,fmt]"), ["PinMatchesNothing"]);
}

#[test]
fn what_pins_nothing_asks_once() {
    for src in ["[pin]", "[pin[nt'x']]", "[pin'x']"] {
        assert_eq!(codes(src), ["PinWithoutForm"], "{src}"); // PN-2 a
    }
    for src in [
        "[pin-rev]",
        "[rev'a'][pin-rev'nope']",
        "[block'b'[part'p'[nt'x']][rev'y'][pin-rev'p']]",
    ] {
        assert_eq!(codes(src), ["PinMatchesNothing"], "{src}"); // PS-3 a
    }
    for src in [
        "[pin-if'ok'[nt'x']]",
        "[pin-else[nt'y']]",
        "[pin-case'v'[nt'z']]",
        "[pin-foo]",       // refused as itself
        "[nt-pin'x']",     // a link of a chain
        "[--t=[pin-rev]]", // read where a call expands it
        "[rev'a'][pin-rev]",
    ] {
        assert_eq!(codes(src), Vec::<String>::new(), "{src}");
    }
}

#[test]
fn a_pin_a_call_expands_points_at_the_call() {
    let src = "[--t=[pin-rev]][nt'a'][--t]";
    let p = read(src);
    let g: Vec<_> = p
        .gaps
        .iter()
        .filter(|g| g.code == "PinMatchesNothing")
        .collect();
    assert_eq!(g.len(), 1);
    assert_eq!(g[0].at.expect("a span").0, src.rfind("[--t").unwrap());
    // what the calling source holds is matched, the body read where it lands
    assert_eq!(codes("[--t=[pin-rev]][rev'a'][--t]"), Vec::<String>::new());
}
