//! EMS-004 ORD-0007: what a PIN lacks, in the XML the model reads.

use glyph_parse::Opts;
use glyph_stores::Context;
use glyph_xml::to_xml;

fn xml(src: &str) -> String {
    to_xml(src, &Opts::new(Context::repository()), false).unwrap_or_else(|_| panic!("{src}"))
}

#[test]
fn a_pin_that_pins_nothing_asks_in_the_package() {
    for (src, want) in [
        ("[pin]", "<needs>the form of the pin</needs>"),
        ("[pin[nt'x']]", "<needs>the form of the pin</needs>"),
        ("[pin-rev]", "<needs>the rev it pins</needs>"),
        ("[rev'a'][pin-rev'nope']", "<needs>the rev it pins</needs>"),
        ("[rev'a'][pin-rev,fmt]", "<needs>the fmt it pins</needs>"),
    ] {
        let x = xml(src);
        assert_eq!(x.matches(want).count(), 1, "{src}: {x}");
        assert_eq!(x.matches("<needs>").count(), 1, "{src}: {x}");
        /* asked again when the way back is emitted, and never doubled */
        let back = glyph_inverse::from_xml(&x).expect("the way back");
        assert_eq!(xml(&back.src), x, "{src}");
    }
    for src in [
        "[rev'a'][pin-rev]",
        "[pin-if'ok'[nt'x']]",
        "[pin-else[nt'y']]",
    ] {
        assert!(!xml(src).contains("<needs>"), "{src}");
    }
}
