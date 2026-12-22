#![cfg_attr(windows, windows_subsystem = "windows")]
//! glyph-shell — the Explorer's window (EMS-004 ORD-0003).
//!
//! `glyph-shell http://127.0.0.1:PORT/PATH` opens one native window on the page
//! the engine serves, and ends when that window closes; `glyph --serve` starts it
//! and stops the engine when it ends (`rust/crates/glyph-cli/src/app.rs`). Any
//! other address is refused, at the command line and on every navigation, so the
//! window shows the engine's origin and nothing else. It is a Windows program, so
//! no console opens behind the window. The webview keeps its storage in the
//! shell's own data folder, named by the identifier in `tauri.conf.json`.

use tauri::{Url, WebviewUrl, WebviewWindowBuilder};

/// The engine's page: `http`, on `127.0.0.1`, with a port.
fn engine_page(arg: &str) -> Result<Url, String> {
    let url: Url = arg.parse().map_err(|e| format!("{arg}: {e}"))?;
    if url.scheme() != "http" || url.host_str() != Some("127.0.0.1") || url.port().is_none() {
        return Err(format!(
            "{arg} is not the engine's page, http://127.0.0.1:PORT/"
        ));
    }
    Ok(url)
}

/// A navigation stays on the origin the window opened.
fn same_origin(page: &Url, to: &Url) -> bool {
    to.scheme() == page.scheme() && to.host_str() == page.host_str() && to.port() == page.port()
}

fn main() {
    let Some(arg) = std::env::args().nth(1) else {
        eprintln!("usage: glyph-shell http://127.0.0.1:PORT/PATH");
        std::process::exit(2);
    };
    let page = match engine_page(&arg) {
        Ok(u) => u,
        Err(e) => {
            eprintln!("glyph-shell: {e}");
            std::process::exit(2);
        }
    };
    let run = tauri::Builder::default()
        .setup(move |app| {
            let origin = page.clone();
            WebviewWindowBuilder::new(app, "main", WebviewUrl::External(page.clone()))
                .title("Glyph")
                .inner_size(1280.0, 800.0)
                .on_navigation(move |to| same_origin(&origin, to))
                .build()?;
            Ok(())
        })
        .run(tauri::generate_context!());
    if let Err(e) = run {
        eprintln!("glyph-shell: {e}");
        std::process::exit(1);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_engine_page_opens() {
        let u = engine_page("http://127.0.0.1:8732/glyph-engine-alias.html?engine=relay").unwrap();
        assert_eq!(u.port(), Some(8732));
    }

    #[test]
    fn any_other_address_is_refused() {
        for a in [
            "https://127.0.0.1:8732/",
            "http://localhost:8732/",
            "http://example.com:8732/",
            "http://127.0.0.1/",
            "file:///C:/glyph-engine-alias.html",
            "not a url",
        ] {
            assert!(engine_page(a).is_err(), "{a}");
        }
    }

    #[test]
    fn a_navigation_stays_on_the_origin() {
        let p = engine_page("http://127.0.0.1:8732/").unwrap();
        assert!(same_origin(
            &p,
            &"http://127.0.0.1:8732/orders".parse().unwrap()
        ));
        assert!(!same_origin(&p, &"http://127.0.0.1:9000/".parse().unwrap()));
        assert!(!same_origin(&p, &"https://example.com/".parse().unwrap()));
    }
}
