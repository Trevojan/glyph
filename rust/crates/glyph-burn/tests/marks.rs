//! EMS-004 ORD-0007, PY-1 a: the burn carries the id of a command, on the head
//! line it writes for it, and a composite's on the head of its formula, as it
//! carries the operands. The JS has no id, so this is held to the decision.

use glyph_burn::{BurnOpts, to_hgml};
use glyph_parse::Opts;
use glyph_stores::Context;

fn burn(src: &str) -> String {
    let parse = Opts::new(Context::repository());
    to_hgml(
        src,
        &BurnOpts {
            parse: &parse,
            keep_text: true,
        },
    )
    .unwrap_or_else(|_| panic!("{src}"))
}

#[test]
fn the_burn_carries_the_id_once() {
    for src in ["[block#core'b'[nt'x']]", "[rwk#core'x']", "[ph#core-who]"] {
        let marked = burn(src);
        assert_eq!(marked.matches("#core").count(), 1, "{src}\n{marked}");
        assert_eq!(
            marked.replace("#core", ""),
            burn(&src.replace("#core", "")),
            "{src}"
        );
    }
}
