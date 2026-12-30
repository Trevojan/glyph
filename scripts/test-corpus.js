/**
 * Glyph Corpus Test Suite v1.1.0 (test-corpus.js)
 *
 * The v1.8 suite counted segments and gave PASS to anything: in the negative
 * cases it incremented the counter in all three branches (including the
 * catch and the "no error" branch), so 9/9 was true by construction, not by
 * merit. This version makes assertions about the AST and the XML, and exits
 * with a non-zero code.
 *
 * Three buckets, because Glyph's design distinguishes three things v1.8
 * lumped together as "negative":
 *
 *   P — positive   : parses clean, no `fix`-severity diagnostic.
 *   I — incomplete : missing information. NOT an error: becomes <needs> in
 *                    the XML and the input stays usable ("an empty slot does
 *                    not block").
 *   N — invalid    : broken syntax or vocabulary, `fix` severity.
 *   R — regression : the v1.8 gaps the unification closed.
 */

"use strict";


import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import path from "node:path";
const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
import G from "./glyph-parser.js";
import * as G_ZIP from "./glyph-zip.js";
import * as CHECK_MOD from "./glyph-check.js";
import * as VOCAB from "./core/vocabulary.js";
import * as STORES from "./core/stores.js";
import { ck } from "./core/emit-ast.js";
import { depsOf } from "./read-expansions.js";
import { graphOf, envelopeOf, CONNECTORS } from "./glyph-graph.js";
import { layout, render, walkOrder, legend, pinsOf, keysOf, frontOf, withPositions, STYLE } from "./glyph-plane.js";
import { nextOrder, placesOf, skeleton, destinations, view, categoryOf, seriesGraph, seriesPlane, draftName, KINDS } from "./glyph-series.js";
import { AREAS, SECTIONS, viewMenu, viewAreas } from "./glyph-nav.js";
import { profilesIn, pack, unpack, keyOf, viewProfiles } from "./glyph-profile.js";
import { nameOf, freeName, sourceOf, asTemplates, viewPackages } from "./glyph-packages.js";
import { apply as editApply, admits, keyed, idOf, index as editIndex, WRITES, OPERATIONS } from "./glyph-edit.js";
import { expandInvocations, checkTemplateConstraints } from "./core/templates.js";
import { checkRules, compileRules } from "./core/rules.js";

/* Stores travel through opts in the cases that need them, so the suite
   doesn't depend on the module's global state or on test order. */
const TPL = require("../.guidelines/.sources/templates.json");
const RULESTORE = require("../.guidelines/.sources/rules.json");
const WITH_TPL = { templates: TPL.templates };
const WITH_RULES = { rules: RULESTORE };
/* Template constraints naming a class ("@coarsen") resolve it through the
   rules store, so those cases need both loaded. */
const WITH_BOTH = { templates: TPL.templates, rules: RULESTORE };

/* The round trips every bucket runs, recorded when the oracle is written
   (EMS-001 ORD-0009): each fromXML and fromAST call with what it answered,
   the source a toXML or toAST of the suite made its input from, and the JS's
   XML of what came back; each toHGML call with what the burn's re-parse
   raises at `fix`. Written after the last bucket, as `inverse.json`. */
const EXPORT_ORACLE = process.argv.includes("--export-oracle");
const TRIPS = [];
if (EXPORT_ORACLE) {
  const EXP = require("../.guidelines/.sources/expansions.json");
  /* the stores the call ran with, as stores.js resolves them — a bucket
     after the registry guard runs on what `useRules` and the rest registered */
  const storeOf = (s, repo) => !s || (typeof s === "object" && !Object.keys(s).length) ? "none" : s === repo ? "repo" : "other";
  const flags = o => ({ templates: storeOf(STORES.templatesOf(o), TPL.templates), rules: storeOf(STORES.rulesOf(o), RULESTORE),
                        expansions: storeOf(STORES.expansionsOf(o), EXP), session: !(o && o.session === false),
                        valency: !(o && o.valency === false), lang: (o && o.lang) || null,
                        projection: (o && o.projection) || null });
  const orig = { toXML: G.toXML, toAST: G.toAST, fromXML: G.fromXML, fromAST: G.fromAST, toHGML: G.toHGML, parse: G.parse };
  const made = new Map();
  const REPO = { templates: TPL.templates, rules: RULESTORE, expansions: EXP };
  const reemit = src => { try { return orig.toXML(src, REPO); } catch (e) { return { thrown: e.message }; } };
  const inverse = (fn, input) => (arg, o) => {
    let r;
    try { r = orig[fn](arg, o); }
    catch (e) { TRIPS.push({ fn: fn, input: input(arg), from: made.get(arg) || null, thrown: e.message }); throw e; }
    TRIPS.push({ fn: fn, input: input(arg), from: made.get(arg) || null, src: r.src, diag: r.diag, reemit: reemit(r.src) });
    return r;
  };
  G.toXML = (src, o) => { const x = orig.toXML(src, o); if (!made.has(x)) made.set(x, { src: src, opts: flags(o) }); return x; };
  G.toAST = (src, o) => { const a = orig.toAST(src, o); made.set(a, { src: src, opts: flags(o) }); return a; };
  G.fromXML = inverse("fromXML", x => x);
  G.fromAST = inverse("fromAST", env => env);
  G.toHGML = (src, o) => {
    const out = orig.toHGML(src, o);
    let fix;
    try { fix = orig.parse(out, o).gaps.filter(g => g.sev === "fix").map(g => g.code); } catch (e) { fix = { thrown: e.message }; }
    TRIPS.push({ fn: "toHGML", src: src, opts: flags(o), out: out, reparseFix: fix });
    return out;
  };
}

/* ------------------------------------------------------------------ *
 * cases
 * ------------------------------------------------------------------ */

const POSITIVE = [
  { id:"P-01", name:"Summarize this.", src:"[SUM]",
    xml:["<summary>", "<needs>what to summarise</needs>"] },
  { id:"P-02", name:"Summarize this, step by step.", src:"[SUM'step by step']",
    xml:["<summary>", "<user-input>step by step</user-input>"], clean:true },
  { id:"P-03", name:"Criticise, considering the context.", src:"[CRIT[CTX]]",
    cmds:["CRIT","CTX"] },
  { id:"P-04", name:"Criticise and ask.", src:"[CRIT[CTX],[ASK;",
    cmds:["CRIT","CTX","ASK"] },
  { id:"P-05", name:"Compare two terms.", src:"[CMP'termo1','termo2']",
    clean:true, xml:["<compare>"] },
  /* the two bare links now say which operator attached them; before, the XML
     could not tell `-impr-fmt` from `-impr,fmt` and neither could fromXML */
  { id:"P-06", name:"Review, improve and format.", src:"[REV-IMPR-FMT]",
    clean:true, cmds:["REV","IMPR","FMT"],
    /* rederived for glyph-package (E2): two consecutive extends are two runs of
       one, not one run of two - PACKAGE_TARGET.md 3.4. Folding them would make
       [REV-IMPR-FMT] and [REV-IMPR,FMT] emit identically, which is the defect E0
       removed. */
    xml:["<review>", "<chain>", "<improve/>", "<format/>"] },
  { id:"P-07", name:"Section A: criticise and propose.", src:"[SECTION'sectA',[CRIT],[PROP[ALT]]]",
    cmds:["SECTION","CRIT","PROP","ALT"] },
  { id:"P-08", name:"Prefix comparison gt.", src:"[COND[gt[VAR'A'],[VAR'B']],[INSTOF[SUM],[ASK;",
    cmds:["COND","GT","VAR","VAR","INSTOF","SUM","ASK"] },
  { id:"P-10", name:"Template invocation.", src:"[--REVCHECK]",
    xml:['<template name="REVCHECK"/>'] },
  { id:"P-13", name:"Default value.", src:"[DEF]", clean:true, xml:["<define/>"] },
  { id:"P-14", name:"Emotion with enthusiasm.", src:"/eth/[BRST'3']",
    clean:true, xml:['<mood dominant="enthusiasm"/>'] },
  { id:"P-15", name:"Block B: verify and conclude.", src:"[BLOCK'blockB',[VRFY],[CNCL]]",
    cmds:["BLOCK","VRFY","CNCL"] },
  { id:"P-16", name:"Segment boundary.", src:"[SUM];[LIM]", segments:2 },
  { id:"P-17", name:"Literal as-is.", src:"[INS[RWK'as-is']]",
    clean:true, xml:["<user-input>as-is</user-input>"] },
  { id:"P-18", name:"Triple auto-close.", src:"[INS[ASSM[ASK;",
    cmds:["INS","ASSM","ASK"] },
  { id:"P-19", name:"Define symbol with DFN.", src:"[DFN'API','Interface de Programação']",
    clean:true, xml:["<define-symbol>"] },
  { id:"P-20", name:"Validate against a specification.", src:"[VAL'solução','especificação']",
    clean:true, xml:["<validate>"] },
  /* v1.1.0.0: these two asserted the v1.7 fusion. With it undone, each side
     stands on its own — EVAL compares against a realistic quality standard,
     CRIT against the declared goal; SPEC is the detailed artefact, ELAB the
     act of detailing. .guidelines/.history/GLOSSARY_CLOSED.md §6.5. */
  { id:"P-21", name:"EVAL is its own command, not an alias of CRIT.", src:"[EVAL'projeto']",
    clean:true, cmds:["EVAL"], xml:["<evaluate>"] },
  { id:"P-22", name:"SPEC is its own command, not an alias of ELAB.", src:"[SPEC'requisito']",
    clean:true, cmds:["SPEC"] },
  { id:"P-23", name:"CTX slots (what, where, when).", src:"[CTX'banco','prodDB','v1.7']",
    clean:true, xml:["<context>","<user-input>prodDB</user-input>"] },
  { id:"P-24", name:"ERROR is a hieroglyph — atomic command, no arity.", src:"[ERROR]",
    clean:true, xml:["<error/>"] },
  { id:"P-25", name:"PROB is composite ERROR+CTX — accepts nested context.", src:"[PROB[CTX'timeout']]",
    clean:true, cmds:["PROB","CTX"], xml:["<problem>","<context>"] },

  /* ---- v1.1.0.0: the vocabulary GLOSSARY.md declared and the engine
     did not have. Half the formulas in expansions.txt referenced these. ---- */
  { id:"P-26", name:"CORE replaces BASE — the command, not the atom keyword.",
    src:"[CORE'o ponto de partida']", clean:true, cmds:["CORE"], xml:["<core>"] },
  { id:"P-27", name:"Context ops read, write and locate inside the scope.",
    src:"[FIND'a variável'][GET'o valor'][ADD'um caso'][SUB'o ruído'][WHR'no parser']",
    clean:true, cmds:["FIND","GET","ADD","SUB","WHR"],
    xml:["<find>","<get>","<add>","<subtract>","<where>"] },
  { id:"P-28", name:"Intensity primitives stand alone — no operand, no <needs>.",
    src:"[HGH][LOW][BOLD][LIGHT]", clean:true,
    xml:["<high/>","<low/>","<bold/>","<light/>"] },
  { id:"P-29", name:"SWITCH takes the states, GO takes what to run.",
    src:"[SWITCH'A','B'][GO'a suíte']", clean:true, cmds:["SWITCH","GO"],
    xml:["<switch>","<go>"] },

  /* ---- v1.1.0.0: the seven v1.7 fusions, undone. Each case pins the side
     that used to disappear into the other. .guidelines/.history/GLOSSARY_CLOSED.md §6.5. ---- */
  { id:"P-30", name:"REV is a reading sweep, not CRIT's formal comparison.",
    src:"[REV'o diff']", clean:true, cmds:["REV"], xml:["<review>"] },
  { id:"P-31", name:"SIMP cuts complexity; CLAR removes ambiguity. Both survive.",
    src:"[SIMP'o texto'][CLAR'o termo']", clean:true, cmds:["SIMP","CLAR"],
    xml:["<simplify>","<clarification>"] },
  { id:"P-32", name:"QST types the block; ASK aims at someone.",
    src:"[QST'cabe em memória?'][ASK'ao time']", clean:true, cmds:["QST","ASK"],
    xml:["<question>","<ask>"] },
  { id:"P-33", name:"FOREX introduces an example; EX is the example itself.",
    src:"[FOREX'o caso do parser'][EX'4d6kh3']", clean:true, cmds:["FOREX","EX"],
    xml:["<for-example>","<example>"] },
  { id:"P-34", name:"ONLYIF is a necessary condition, COND a generic gate.",
    src:"[ONLYIF'o teste passar'][COND'houver tempo']", clean:true,
    cmds:["ONLYIF","COND"], xml:["<only-if>","<condition>"] },
  /* the one declared source with characters outside the BMP (EMS-002
     ORD-0005, question 2 of the EMS-001 return, answered a): each of them is
     two UTF-16 units and one character, so lev and every projection after
     the lexer are held to the units the JS counts, in a literal, in a
     criticised operand and in the prose after the commands */
  { id:"P-35", name:"Letters and signs outside the BMP travel whole.",
    src:"[nt'𝔾 é a letra do glifo, 🜂 o fogo'][crit'𝔊𝔩𝔶𝔭𝔥 😀'] 🜂 prosa fora", clean:true,
    cmds:["NT","CRIT"], xml:["<user-input>𝔾 é a letra do glifo, 🜂 o fogo</user-input>",
                             "<user-input>𝔊𝔩𝔶𝔭𝔥 😀</user-input>", "<off>🜂 prosa fora</off>"] }
];

const INCOMPLETE = [
  { id:"I-01", name:"IF with no condition becomes <needs>", src:"[IF;",
    code:"UnfilledSlot", xml:["<needs>the condition</needs>"] },
  { id:"I-02", name:"CMP with a single term warns", src:"[CMP'a']",
    code:"SingletonList" },
  { id:"I-06", name:"Template not defined in this session", src:"[--NAOEXISTE]",
    code:"UndefinedTemplate" },
  { id:"I-08", name:"GT missing the second term", src:"[gt'A']",
    code:"MissingOperand", xml:['<needs slot="2">the second term</needs>'] },
  { id:"I-09", name:"DFN missing the meaning", src:"[DFN'símbolo']",
    code:"MissingOperand", xml:['<needs slot="2">the meaning</needs>'] },
  { id:"I-10", name:"VAL missing the external criterion", src:"[VAL'alvo']",
    code:"MissingOperand", xml:['<needs slot="2">the external criterion</needs>'] }
];

const INVALID = [
  /* v1.1.0.0: BASE is no longer a command — it is only the keyword on the
     right-hand side of expansions.txt, meaning "this one is an atom". Writing
     it as a command has to fail, or the collision the rename fixed comes
     back through the parser. */
  { id:"N-13", name:"BASE is no longer a command — CORE took its place",
    src:"[BASE'o ponto de partida']", code:"UnknownCommand" },
  { id:"N-03", name:"SECTION with no literal name", src:"[SECTION,[CRIT]]",
    code:"MissingStructName" },
  { id:"N-04", name:"Dangling extension", src:"[COND-]",
    code:"DanglingChain" },
  { id:"N-05", name:"Unterminated literal", src:"[SUM'abc",
    code:"UnterminatedLiteral" },
  { id:"N-09", name:"FAIL outside the vocabulary", src:"[IF[INS[FAIL]],[MAND[FMT]",
    code:"UnknownCommand", xml:['<unresolved tag="FAIL"'] },
  { id:"N-11", name:"BOGUS outside the vocabulary", src:"[CRIT[CTX],[IF[BOGUS],[WARN];",
    code:"UnknownCommand" },
  { id:"N-12", name:"ABREV outside the vocabulary", src:"[AVD[ABREV'X']]",
    code:"UnknownCommand" },
    /* was a second N-13. Two different vectors under one id: both ran and both
       passed, but the snapshot is keyed by id, so one silently replaced the
       other and [BASE'…'] was never covered byte for byte. Found by D-04. */
  { id:"N-22", name:"] with no open command", src:"[SUM]]",
    code:"UnmatchedCloseBracket" },
  { id:"N-14", name:"[logic] with no [/logic]", src:"[logic]a = 1",
    code:"UnclosedLogic" },
  { id:"N-15", name:"[/sum] closes an unopened command", src:"[crit][/sum]",
    code:"UnmatchedCloseTag" },
  { id:"N-16", name:"[ with no name", src:"[ ]",
    code:"EmptyCommandName" },
  { id:"N-17", name:"Template definition with no body", src:"[--t=",
    code:"EmptyTemplateDefinition" },

  /* OPERATOR_TARGET §8.2. Three constructs that used to be swallowed in
     silence or, worse, announced by a diagnostic that reported the wrong
     thing. Bucket N and not bucket I, because "an empty slot does not block"
     protects information that is MISSING and never information that is
     MALFORMED — conflating the two is what produced all three. */
  { id:"N-18", name:"`/` inside a chain is refused, not read as a mood",
    src:"[in-rwk/ctx]", code:"SlashInChain" },
  { id:"N-19", name:"a chain `/` run whose head is a real emotion code",
    src:"[in-rwk/ins/fmt]", code:"SlashInChain" },
  { id:"N-20", name:"the abandoned \\emo\\ spelling is refused by name",
    src:"\\eth\\[ins`x`]", code:"BackslashMood" },
  { id:"N-21", name:"an off-table mood code is discarded at fix, not noted",
    src:"/eth/xyz/[ins`x`]", code:"UnknownEmotion" }
];

/* The four v1.8 gaps: tokens the standalone parser silently dropped, plus
   the data-suffix leak inside the [logic] block. */
const REGRESSION = [
  { id:"R-01", name:"hyphen chain preserves every link", src:"[REV-IMPR-FMT]",
    cmds:["REV","IMPR","FMT"] },
  { id:"R-02", name:"free text survives as <off>", src:"[INS] escreva isto aqui",
    xml:["<off>escreva isto aqui</off>"] },
  { id:"R-03", name:";; emits a break instead of vanishing", src:"[SUM];;[LIM]",
    xml:["<break/>"] },
  { id:"R-04", name:"[logic] block reaches the XML", src:"[logic-dano]\nhp = 3d6kh2\n[/logic]",
    xml:['<logic name="dano">', '<rule kind="let" var="hp">'] },
  { id:"R-05", name:"kh suffix does not leak as a variable", src:"[logic]\nroll = 4d6kh3\n[/logic]",
    xmlAbsent:['<needs var="kh3">'] }
];

/* Long blocks: in Glyph every `[` without a `]` nests, so a long query
   grows deep, not wide. These cases pin down the three breakages that caused. */
const LONG = [
  { id:"L-01", name:"XML emitter does not overflow the stack at 8000 levels",
    src:"[ins".repeat(8000) + ";", noThrow:true },
  { id:"L-02", name:"AST does not overflow, truncates with a marker",
    src:"[ins".repeat(2000) + ";", noThrow:true, astTruncated:true },
  { id:"L-03", name:"indent has a ceiling: XML grows linearly, not quadratically",
    src:"[ins".repeat(400) + ";", maxXmlBytes:40000 },
  { id:"L-04", name:"r- block preserves the content, not just the summary",
    src:"r-[tgt`user command blocks`[skep[crit-[scru",
    xml:["<user-input>user command blocks</user-input>", 'expects="target,sceptic,criticise,scrutinise"'] },
  { id:"L-05", name:"deep nesting gets flagged",
    src:"[ins".repeat(12) + ";", code:"DeepNesting" },
  { id:"L-06", name:"`;` closing a lot at once gets flagged",
    src:"[ins".repeat(12) + ";", code:"MassAutoClose" },
  { id:"L-07", name:"command written without a bracket doesn't turn into silent prose",
    src:"rd [ctx'engine']", code:"LooseCommandWord" },
  { id:"L-08", name:"ordinary prose is not a false positive",
    src:"[ins`x`] uma frase inteira de prosa aqui", codeAbsent:"LooseCommandWord" }
];

/* Templates: through v1.0.9.1 the invocation didn't bring in the definition's
   body, not even in the same message. The reader was what connected the ends. */
const TEMPLATES = [
  { id:"T-01", name:"invocation expands the definition's body",
    src:"[--germinate'analise','clareza']", opts:WITH_TPL,
    xml:['expanded="true"', "<skill>", "<user-input>tree logic structure</user-input>"] },
  { id:"T-02", name:"positional binding fills in declaration order",
    src:"[--germinate'analise','clareza']", opts:WITH_TPL,
    xml:['<user-input slot="alvo">analise</user-input>',
         '<user-input slot="criterio">clareza</user-input>'] },
  { id:"T-03", name:"binding by name fills the right slot",
    src:"[--germinate[ph-criterio'clareza']]", opts:WITH_TPL,
    xml:['<user-input slot="criterio">clareza</user-input>', '<needs slot="alvo">'] },
  { id:"T-04", name:"unfilled slot becomes <needs>, does not block",
    src:"[--germinate]", opts:WITH_TPL,
    xml:['<needs slot="alvo">', '<needs slot="criterio">'], noFix:true },
  { id:"T-05", name:"extra call content survives the expansion",
    src:"[--germinate'a','b'[mand[tgt`extra`]]]", opts:WITH_TPL,
    xml:["<mandatory>", "<user-input>extra</user-input>"] },
  { id:"T-06", name:"the template's gloss travels as means",
    src:"[--germinate'a','b']", opts:WITH_TPL, xml:['means="'] },
  { id:"T-07", name:"a direct cycle is interrupted and reported",
    src:"[--loop]", code:"TemplateCycle",
    opts:{ templates:{ loop:{ body:"[--loop]", params:[] } } } },
  { id:"T-08", name:"an indirect cycle too",
    src:"[--a]", code:"TemplateCycle",
    opts:{ templates:{ a:{ body:"[--b]", params:[] }, b:{ body:"[--a]", params:[] } } } },
  { id:"T-09", name:"broken syntax in the stored body bubbles up",
    src:"[--quebrado]", code:"UnterminatedLiteral",
    opts:{ templates:{ quebrado:{ body:"[sum'abc", params:[] } } } },
  { id:"T-10", name:"unknown template stays just a warning",
    src:"[--naoexiste]", opts:WITH_TPL, code:"UndefinedTemplate", noFix:true },
  { id:"T-11", name:"repeatable slot: 2 candidates by position (default)",
    src:"[--best-of'ctx','A','B','crit']", opts:WITH_TPL,
    xml:["<user-input slot=\"a\">A</user-input>", "<user-input slot=\"b\">B</user-input>"],
    xmlAbsent:["slot=\"more\""] },
  { id:"T-12", name:"repeatable slot: N candidates via repeated [ph-more]",
    src:"[--best-of'ctx','A','B'[ph-more'C'][ph-more'D'][ph-criterion'crit']]", opts:WITH_TPL,
    xml:["<user-input slot=\"more\">C</user-input>", "<user-input slot=\"more2\">D</user-input>",
         "<user-input slot=\"criterion\">crit</user-input>"] }
];

/* Template inclusion: a known command never vanishes (decided 2026-10-25,
   with the Regent's answers on fills and on source definitions). What a call
   writes reaches the expansion — what a named fill holds past its value
   travels with it into the hole's place under the hole's slot, a fill no hole
   names lands after the body under its own name, a literal past every
   parameter lands after the body — and a definition written in the source
   expands where it is called, over the store. A bucket of its own, held by
   the round trip (RT-08, RT-09) and by the parse probes, not by the snapshot:
   ORACLE_COVERAGE carries one declared source per new code. */
const INCLUSION = [
  { id:"TI-01", name:"a named fill carries its command into the hole's place",
    src:"[--reinforce[ph-rule'a'[crit'x']][ph-why'b']]", opts:WITH_TPL, noFix:true,
    xml:[/<mandatory[^>]*>\s*<user-input slot="rule">a<\/user-input>\s*<criticise slot="rule">/] },
  { id:"TI-02", name:"a fill with no value keeps the hole asking, and its command after it",
    src:"[--reinforce[ph-rule[crit'x']]'b']", opts:WITH_TPL, noFix:true,
    xml:[/<needs slot="rule">[^<]*<\/needs>\s*<criticise slot="rule">/, '<user-input slot="why">b</user-input>'] },
  { id:"TI-03", name:"a fill no hole names lands after the body, under its own name",
    src:"[--reinforce'a''b'[ph-zzz'v'[crit'x']]]", opts:WITH_TPL, code:"TemplateUnknownParam",
    xml:[/<\/reason>\s*<user-input slot="zzz">v<\/user-input>\s*<criticise slot="zzz">/] },
  { id:"TI-04", name:"a hole filled twice binds the first value, and keeps the second",
    src:"[--reinforce[ph-rule'a'][ph-rule'z'[crit'x']]'b']", opts:WITH_TPL, noFix:true,
    xml:[/<user-input slot="rule">a<\/user-input>\s*<user-input slot="rule">z<\/user-input>\s*<criticise slot="rule">/] },
  { id:"TI-05", name:"a literal past every parameter lands after the body",
    src:"[--reinforce'a''b''c']", opts:WITH_TPL, noFix:true,
    xml:[/<\/reason>\s*<user-input>c<\/user-input>/] },
  { id:"TI-06", name:"a definition written in the source expands where it is called",
    src:"[--t=[crit'x']][--t]", opts:WITH_TPL, noFix:true, codeAbsent:"UndefinedTemplate",
    xml:[/<template name="t" expanded="true">\s*<criticise>/] },
  { id:"TI-07", name:"its holes bind by position, in the order the body names them",
    src:"[--t=[mand[ph-x`q`],[ph-y`r`]]][--t'a''b']", opts:WITH_TPL, noFix:true,
    xml:['<user-input slot="x">a</user-input>', '<user-input slot="y">b</user-input>'] },
  { id:"TI-08", name:"a definition written twice is refused, and the first holds",
    src:"[--t=[crit'x']][--t=[sum'y']][--t]", opts:WITH_TPL, code:"TemplateDefinedTwice",
    xml:[/<template name="t" expanded="true">\s*<criticise>/] },
  { id:"TI-09", name:"the source definition is the one its call reads, over the store",
    src:"[--reinforce=[crit[ph-q`what`]]][--reinforce'x']", opts:WITH_TPL, noFix:true,
    xml:[/<template name="reinforce" expanded="true">\s*<criticise>/, '<user-input slot="q">x</user-input>'],
    xmlAbsent:["<priority"] },
  { id:"TI-10", name:"a definition declares: its body names a result only where it is called",
    src:"[--t=[sum'a'[ctx]]][--t]", opts:WITH_TPL, noFix:true, codeAbsent:"DuplicateBinding" },
  { id:"TI-11", name:"the shape a template promises holds for what a fill carried",
    src:"[--loop[ph-target'x'[gen'y']]'p''u']", opts:WITH_BOTH, code:"TemplateConstraint:no-coarsen" },
  /* a hole that holds more is a <placeholder> (EMS-002 ORD-0026), and what the
     fill carried stays inside it: [answer, …carried, …held] */
  { id:"TI-12", name:"in a <placeholder>, the answer, then what the fill carried, then what the hole held",
    src:"[--t=[mand[ph-x`q`[crit'h']]]][--t[ph-x'a'[sum'c']]]", opts:WITH_TPL, noFix:true,
    xml:[/<placeholder[^>]*>\s*<user-input slot="x">a<\/user-input>\s*<summary slot="x">\s*<user-input>c<\/user-input>\s*<\/summary>\s*<criticise>/] },
  { id:"TI-13", name:"in an unfilled <placeholder>, the question, then what the fill carried, then what the hole held",
    src:"[--t=[mand[ph-x`q`[crit'h']]]][--t[ph-x[sum'c']]]", opts:WITH_TPL, noFix:true,
    xml:[/<placeholder[^>]*>\s*<needs slot="x">q<\/needs>\s*<summary slot="x">\s*<user-input>c<\/user-input>\s*<\/summary>\s*<criticise>/] }
];

/* Template constraints: the rules above are local (command vs command).
   These check the SHAPE a template promised, only inside its own expansion —
   the gap that let a loop be handed commands dissolving the loop itself. */
const CONSTRAINTS = [
  { id:"K-01", name:"template intacto não acusa nada",
    src:"[--loop'a arquitetura','um nível mais fino','quando couber numa página']",
    opts:WITH_BOTH, codeAbsent:"TemplateConstraint:", noFix:true },
  { id:"K-02", name:"improvisar DENTRO da passagem é permitido",
    src:"[--loop'x','y','z'[brst'ideias para a próxima passagem']]",
    opts:WITH_BOTH, codeAbsent:"TemplateConstraint:" },
  { id:"K-03", name:"regredir o nível de detalhe é sinalizado",
    src:"[--loop'x','y','z'[gen'o padrão geral']]",
    opts:WITH_BOTH, code:"TemplateConstraint:no-coarsen", noFix:true },
  { id:"K-04", name:"abandonar o laço é sinalizado",
    src:"[--loop'x','y','z'[instof'outro alvo']]",
    opts:WITH_BOTH, code:"TemplateConstraint:no-exit", noFix:true },
  { id:"K-05", name:"[ovr] isenta: a saída foi pedida em voz alta",
    src:"[--loop'x','y','z'[ovr[gen'o padrão']]]",
    opts:WITH_BOTH, codeAbsent:"TemplateConstraint:" },
  { id:"K-06", name:"o mesmo comando fora do template não acusa",
    src:"[gen'x']", opts:WITH_BOTH, codeAbsent:"TemplateConstraint:" },
  { id:"K-07", name:"template sem constraints declaradas segue livre",
    src:"[--germinate'a','b'[gen'x']]", opts:WITH_BOTH, codeAbsent:"TemplateConstraint:" },
  { id:"K-08", name:"sem store de regras, a classe não resolve e nada é checado",
    src:"[--loop'x','y','z'[gen'x']]", opts:WITH_TPL, codeAbsent:"TemplateConstraint:" },
  { id:"K-09", name:"a mensagem carrega o reparo, não só a queixa",
    src:"[--loop'x','y','z'[gen'x']]", opts:WITH_BOTH,
    messageHas:"depois que [cond] fechar o laço" }
];

/* Semantic rules: pairs, order and precondition. The criterion that was
   missing for "commands don't contradict each other". */
/* ------------------------------------------------------------------ *
 * Oracle coverage (M01, INTAKE-RUST-LADDER.md)
 *
 * One declared source per diagnostic code the arrays above never reached.
 * Eight of these had no test anywhere in this file; the others were tested
 * with inline sources, which have no id and so never reached the snapshot or
 * the oracle a port is held to. Declared, they travel in both. TemplateCycle
 * is not among them: it needs a cyclic store, and T-07 and T-08 bring one,
 * which the snapshot honours (O5, EMS-002 ORD-0011).
 * ------------------------------------------------------------------ */
const ORACLE_COVERAGE = [
  /* the colon, retired (2026-10-26): a recogniser at `ask`, the text kept */
  { id:"OC-01", src:"[crit: a,b,c]", code:"RetiredColon" },
  { id:"OC-02", src:"[logic]\nx = 1\ny = x < 5\n[/logic]", code:"CapFloorNotice" },
  { id:"OC-03", src:"[logic]\na = 1\na = 2\n[/logic]", code:"DuplicateBinding" },
  { id:"OC-04", src:"[logic]\na = 1\n!\n[/logic]", code:"EmptyLogicLine" },
  { id:"OC-05", src:"[crit'x'] . [ask'y']", code:"LooseDots" },
  { id:"OC-06", src:"[crit'x'] if [ask'y']", code:"LooseKeyword" },
  { id:"OC-07", src:"[logic]\na = 1\n? a\n[/logic]", code:"MissingConsequent" },
  { id:"OC-08", src:"[crit'x'][off] the rest is prose", code:"UnclosedOffMode" },
  { id:"OC-09", src:"[logic]\ny = z + 1\n[/logic]", code:"UndefinedVariable" },
  { id:"OC-10", src:"[--reinforce[ctx],`interprete`]", code:"TemplateParamNotLiteral" },
  { id:"OC-11", src:"[nt`a ] b`]", code:"TruncatedLiteral" },
  { id:"OC-12", src:"[raw] never closed", code:"UnclosedRaw" },
  /* the inclusion of 2026-10-25 (EMS-002 ORD-0024): a stray [on] is the
     command ON, and says nothing was off */
  { id:"OC-13", src:"[crit'x'][on] the rest is read", code:"UnmatchedOnMode" },
  /* the inclusion of 2026-10-25, on fills and source definitions: a fill no
     hole names, and a template defined twice in one package */
  { id:"OC-14", src:"[--reinforce'a''b'[ph-zzz'v']]", code:"TemplateUnknownParam" },
  { id:"OC-15", src:"[--t=[ctx'x']][--t=[ctx'y']][--t]", code:"TemplateDefinedTwice" },
  /* the part, restored (2026-11-11, EMS-002 ORD-0033): one that no block holds */
  { id:"OC-16", src:"[part'dish-cutlery']", code:"PartOutsideBlock" }
];

/* ------------------------------------------------------------------ *
 * PA — the part, restored (EMS-002 ORD-0033)
 *
 * The Regent's design of 2026-10-15 (INTAKE-EFFECTS.md §8.2) as he answered
 * INTAKE-PART.md §4 on 2026-11-11: `[part]` is PT, the struct that slices a
 * block as a block slices a section (P1 a); its first literal is its name,
 * `name` and `binds` (P2 a); each further literal is one level of its label
 * (P3 b); a part no block holds emits as written and asks which block it
 * slices (P4 a); and the label travels as written (P5 a). The example of the
 * design reads as sibling blocks. Each case was seen failing on 1008c2a
 * before it counted, and both ways back must give the same document again.
 *
 * Declared in the snapshot by OC-16 alone; the Rust is held by the parse
 * probes, which take every source below.
 * ------------------------------------------------------------------ */
const PART = [
  { id:"PA-01", name:"the example of the design reads as sibling blocks, each part named inside its block",
    src:"[section'dish'\n[block'ingredients'\n[nt'salt'][nt'butter']\n[part'sa or bu'[ask'needs salt or butter?'\n]]]\n" +
        "[block'prepare'\n[nt'boil'][nt'oven']\n[part'bo or ov'[ask'send to boil or to oven?']\n]]];\n" +
        "r-[nt'recipe: \"le Fishe au Chocolat\". sa or bu, bo or ov'];",
    clean:true, segments:2,
    xml:[/<block name="ingredients" binds="ingredients">[\s\S]*?<part name="sa or bu">\n\s*<ask>[\s\S]*?<\/block>\n\s*<block name="prepare" binds="prepare">/,
         /<part name="bo or ov">\n\s*<ask>/],
    xmlAbsent:[' n="', "imperative", "the block it slices"] },
  { id:"PA-02", name:"the first literal is the name, it binds, and a reference resolves to the part",
    src:"[block'dish'[part'core'[ask'x']]][ref'core']", clean:true,
    xml:['<part name="core" binds="core">', '<user-input ref="core">core</user-input>'], xmlAbsent:[' n="', "<needs"] },
  { id:"PA-03", name:"one literal per level: the first names the part, and each of the others is one level",
    src:"[block'b'[part'h0','h1','h2']]", codeAbsent:"PartOutsideBlock",
    xml:[/<part name="h0">\n\s*<user-input>h1<\/user-input>\n\s*<user-input>h2<\/user-input>\n\s*<\/part>/] },
  { id:"PA-04", name:"a comma inside a literal is the text of that one level",
    src:"[block'b'[part'h0','h1,h2']]",
    xml:[/<part name="h0">\n\s*<user-input>h1,h2<\/user-input>\n\s*<\/part>/] },
  { id:"PA-05", name:"a part no block holds emits as written and asks which block it slices",
    src:"[section'dish'[part'dish-cutlery']]", code:"PartOutsideBlock",
    xml:[/<part name="dish-cutlery">\n\s*<needs>the block it slices<\/needs>\n\s*<\/part>/] },
  { id:"PA-06", name:"the label travels as written, and nothing resolves it",
    src:"[block'b'[part'house-kitchen-pantry-item-salt']]", codeAbsent:"PartOutsideBlock",
    xml:['<part name="house-kitchen-pantry-item-salt"/>'], xmlAbsent:["ref="] },
  { id:"PA-07", name:"a part with no name is broken structure",
    src:"[block'b'[part[ask'x']]]", code:"MissingStructName", noFix:false, requireFix:true, xmlAbsent:[" name=\"\""] },
  { id:"PA-08", name:"the body of a definition asks nothing, and a call inside a block neither",
    src:"[--t=[part'q'[ask'x']]][block'k'[--t]]", codeAbsent:"PartOutsideBlock", xmlAbsent:["the block it slices"] },
  { id:"PA-09", name:"a call no block holds asks, where the body occurs",
    src:"[--t=[part'q'[ask'x']]][--t]", code:"PartOutsideBlock",
    xml:[/<template name="t" expanded="true">\n\s*<part name="q" binds="q">\n\s*<needs>the block it slices<\/needs>/] },
  { id:"PA-10", name:"a part written as a chain link holds no operand, and is not asked for a block",
    src:"[nt-part'x']", codeAbsent:"PartOutsideBlock", noFix:false, xmlAbsent:["the block it slices"] }
];

/* ------------------------------------------------------------------ *
 * PH — a command held by a placeholder reaches the XML (EMS-002 ORD-0026)
 *
 * A hole that holds nothing but its name and its question is the bare <needs>
 * line it always was. One that holds more — a nested command, a chain link,
 * another literal, prose — is the <placeholder> XML_REFERENCE §7 already
 * names, its <needs> unchanged inside (PACKAGE_TARGET G3), standing where the
 * question was written. The `-` straight after `[ph` binds the one name; any
 * other bare tag in the hole is a chain link. A filled template hole keeps
 * what it held. Each case was seen failing on cda8d0b before it counted, and
 * both ways back must give the same document again.
 *
 * Not declared in the snapshot: no new code needs a declared source (M01),
 * so the Rust is held by the parse probes instead.
 * ------------------------------------------------------------------ */
const HELD_TPL = { templates: {
  held: { gloss: "A hole that holds an example.", params: [{ name: "target" }],
          body: "[crit[ph-target`what to fix`[ex'the login handler']]]" } } };
const PLACEHOLDER = [
  { id:"PH-01", name:"a hole with a question holds a nested command", src:"[ph'q'[crit'x']]",
    code:"PlaceholderPending", xml:["<placeholder", "<needs>q</needs>", "<criticise>", "<user-input>x</user-input>"] },
  { id:"PH-02", name:"a named hole holds a nested command", src:"[ph-a[crit'x']]",
    code:"PlaceholderPending", xml:["<placeholder", '<needs slot="a">sem resposta</needs>', "<criticise>"] },
  { id:"PH-03", name:"after the hole's name, `-` is a chain link", src:"[ph-a-crit]",
    code:"PlaceholderPending", xml:["<placeholder>", "<chain>", "<criticise/>", '<needs slot="a">sem resposta</needs>'] },
  { id:"PH-04", name:"a link after the question is a link, not the hole's name", src:"[ph'q'-crit]",
    code:"PlaceholderPending", xml:["<placeholder>", "<needs>q</needs>", "<criticise/>"], xmlAbsent:['slot="crit"'] },
  { id:"PH-05", name:"a link after a space is a link, not the hole's name", src:"[ph -crit]",
    code:"PlaceholderPending", xml:["<placeholder>", "<needs>sem resposta</needs>", "<criticise/>"], xmlAbsent:["slot="] },
  { id:"PH-06", name:"a link after a nested command is a link", src:"[ph[crit'x']-rev]",
    code:"PlaceholderPending", xml:["<criticise>", "<review/>"], xmlAbsent:['slot="rev"'] },
  { id:"PH-07", name:"a `,` after the name heads the chain the name opened", src:"[ph-a,crit]",
    code:"PlaceholderPending", xml:["<chain>", "<criticise/>"], xmlAbsent:['chain="item"'] },
  { id:"PH-08", name:"an unknown word after the name is not a second name", src:"[ph-a-zzz]",
    code:"UnknownCommand", noFix:false, requireFix:true, xml:['<unresolved tag="zzz"/>', '<needs slot="a">sem resposta</needs>'] },
  { id:"PH-09", name:"a second literal stays in the hole", src:"[ph'q''r']",
    code:"PlaceholderPending", xml:["<placeholder>", "<needs>q</needs>", "<user-input>r</user-input>"] },
  { id:"PH-10", name:"prose stays in the hole", src:"[ph'q' prose]",
    code:"PlaceholderPending", xml:["<placeholder>", "<off>prose</off>"] },
  { id:"PH-11", name:"the command the frame asks about is in the document", src:"[ph[ctx]]",
    code:"UnfilledSlot", xml:["<placeholder", "<context>", "<needs>what it refers to</needs>"] },
  { id:"PH-12", name:"the question binds, and the document says so", src:"[ph'q'[crit'x']][ctx'q']",
    code:"PlaceholderPending", xml:['<placeholder binds="q">', '<user-input ref="q">q</user-input>'] },
  { id:"PH-13", name:"a filled hole keeps what it held, and asks nothing", src:"[--held'the parser']", opts:HELD_TPL,
    codeAbsent:"PlaceholderPending", xml:["<placeholder>", '<user-input slot="target">the parser</user-input>', "<example>"] },
  { id:"PH-14", name:"an empty hole of a template keeps what it held", src:"[--held]", opts:HELD_TPL,
    code:"PlaceholderPending", xml:["<placeholder>", '<needs slot="target">what to fix</needs>', "<example>"] },
  { id:"PH-15", name:"a hole of name and question alone is still <needs> alone", src:"[ph-a`q`]",
    code:"PlaceholderPending", xml:['<needs slot="a">q</needs>'], xmlAbsent:["<placeholder"] },
  { id:"PH-16", name:"a hole of a name alone is still <needs> alone", src:"[ph-a]",
    code:"PlaceholderPending", xml:['<needs slot="a">sem resposta</needs>'], xmlAbsent:["<placeholder"] }
];

const RULE_CASES = [
  { id:"C-01", name:"pair: mand + opt siblings", src:"[mand'x'][opt'x']", opts:WITH_RULES,
    code:"Rule:mand-opt", requireFix:true },
  { id:"C-02", name:"pair: mand ancestor of opt", src:"[mand[opt'x']]", opts:WITH_RULES,
    code:"Rule:mand-opt" },
  { id:"C-03", name:"pair: alw + nev", src:"[alw][nev]", opts:WITH_RULES,
    code:"Rule:alw-nev", requireFix:true },
  { id:"C-04", name:"redundancy: req + dont is ask, not fix", src:"[req'log'][dont'log']",
    opts:WITH_RULES, code:"Rule:req-dont", noFix:true },
  { id:"C-05", name:"weakening: ins + opt", src:"[ins'x'][opt'x']",
    opts:WITH_RULES, code:"Rule:ins-opt", noFix:true },
  { id:"C-06", name:"[ovr] exempts: the overlap was requested on purpose", src:"[ovr[mand'x'][opt'x']]",
    opts:WITH_RULES, codeAbsent:"Rule:mand-opt" },
  { id:"C-07", name:"cmp + dist still isn't a rule", src:"[cmp'a','b'][dist'a','b']",
    opts:WITH_RULES, codeAbsent:"Rule:" },
  { id:"C-08", name:"crit + impr still isn't a rule", src:"[crit'x'][impr'x']",
    opts:WITH_RULES, codeAbsent:"Rule:" },
  { id:"C-09", name:"no store loaded, nothing gets checked", src:"[mand'x'][opt'x']",
    opts:{}, codeAbsent:"Rule:" },
  { id:"C-10", name:"order: thinking before elab", src:"[crit'x'][elab'x']",
    opts:WITH_RULES, code:"Rule:elab-before-thinking" },
  { id:"C-11", name:"correct order does not flag", src:"[elab'x'][crit'x']",
    opts:WITH_RULES, codeAbsent:"Rule:elab-before-thinking" },
  { id:"C-12", name:"precondition: brst with no framing", src:"[brst'ideias']",
    opts:WITH_RULES, code:"Rule:brst-needs-frame" },
  { id:"C-13", name:"precondition satisfied by [ctx]", src:"[ctx'motor'][brst'ideias']",
    opts:WITH_RULES, codeAbsent:"Rule:brst-needs-frame" },
  { id:"C-14", name:"precondition: hyp with no subject", src:"[hyp'talvez X']",
    opts:WITH_RULES, code:"Rule:hyp-needs-subject" },
  { id:"C-15", name:"the suggested repair travels in the message", src:"[pos'x'][ngt'x']",
    opts:WITH_RULES, code:"Rule:pos-ngt", messageHas:"pos + cond + ngt" }
];

/* Guard: rules must not turn normal usage into an error. Runs the positive
   corpus with the store loaded and requires that nothing becomes `fix`. */
const POSITIVE_WITH_RULES = POSITIVE.map(tc => ({
  id: tc.id + "+R", name: tc.name + " (with rules)",
  src: tc.src, opts: { rules: RULESTORE, templates: TPL.templates }
}));

/* ------------------------------------------------------------------ *
 * runner
 * ------------------------------------------------------------------ */

let failures = [];

/* Ids whose expectation is already correct but whose PRODUCER has not landed.
   Same discipline as `awaiting` in runGroup, and as RT-02 and SN-01: expected to
   fail now, and a failure the moment it starts passing, because a pin that
   outlives its reason is how a real regression hides. */
const AWAITING = {};
""
  .split(" ").forEach(id => { AWAITING[id] = "E4"; });

function awaitCheck(id, why) {
  const owed = AWAITING[id];
  if (!owed) return null;
  return why
    ? { pass: true,  line: "  \u23f8 " + id + "  (awaiting " + owed + ")" }
    : { pass: false, line: "  \u2717 " + id + ": passes now \u2014 " + owed +
                           " has landed; remove it from AWAITING" };
}


function commandsOf(res) {
  const out = [];
  res.segments.forEach(s => G.walk(s.children, n => {
    if (n.canonical) out.push(n.canonical);
  }));
  return out;
}

/** Runs one case and returns the list of failure reasons (empty = passed). */
function check(tc, rules) {
  const why = [];
  let res, xml, astJson;
  try {
    res = G.parse(tc.src, tc.opts);
    xml = G.buildXml(res.segments);
    // serialize AND stringify: V8's JSON.stringify recurses and is where it used to overflow
    const ast = G.serializeAST(res.segments, res.gaps);
    astJson = JSON.stringify(ast);
    if (tc.astTruncated && !ast.truncatedNodes)
      why.push("expected a marked truncation in the AST, none came");
  } catch (err) {
    return ["unexpected exception (" + err.constructor.name + "): " + err.message.slice(0, 60)];
  }

  if (tc.maxXmlBytes && xml.length > tc.maxXmlBytes)
    why.push("XML with " + xml.length + " bytes, expected at most " + tc.maxXmlBytes +
             " — indentation is probably quadratic again");

  // prefix, so "Rule:" covers any semantic rule
  if (tc.codeAbsent && res.gaps.some(g => String(g.code).startsWith(tc.codeAbsent)))
    why.push("got code " + tc.codeAbsent + ", which should not appear: " +
             res.gaps.map(g => g.code).join(", "));

  if (tc.messageHas && !res.gaps.some(g => g.plain.includes(tc.messageHas)))
    why.push("no message contains: " + tc.messageHas);

  const fix = res.gaps.filter(g => g.sev === "fix");
  const codes = res.gaps.map(g => g.code);

  // the case may override the group's default rule
  const wantNoFix = tc.noFix !== undefined ? tc.noFix : rules.noFix;
  const wantFix = tc.requireFix !== undefined ? tc.requireFix : rules.requireFix;

  if (wantNoFix && fix.length)
    why.push("expected zero `fix` diagnostics, got: " + fix.map(g => g.code).join(", "));

  if (wantFix && !fix.length)
    why.push("expected at least one `fix` diagnostic, got none");

  if (tc.clean && res.gaps.length)
    why.push("expected no diagnostics, got: " + codes.join(", "));

  if (tc.code && codes.indexOf(tc.code) === -1)
    why.push("expected code " + tc.code + ", got: " + (codes.join(", ") || "none"));

  if (tc.code && wantFix) {
    const hit = res.gaps.filter(g => g.code === tc.code)[0];
    if (hit && hit.sev !== "fix")
      why.push(tc.code + " came with severity `" + hit.sev + "`, expected `fix`");
  }

  if (tc.cmds) {
    const got = commandsOf(res);
    if (got.join(",") !== tc.cmds.join(","))
      why.push("commands [" + got.join(",") + "] != expected [" + tc.cmds.join(",") + "]");
  }

  if (tc.segments !== undefined && res.segments.length !== tc.segments)
    why.push("segments " + res.segments.length + " != " + tc.segments);

  /* a fragment, or a pattern where what matters is that one element follows another */
  (tc.xml || []).forEach(frag => {
    if (frag instanceof RegExp ? !frag.test(xml) : xml.indexOf(frag) === -1) why.push("XML does not contain: " + frag);
  });
  (tc.xmlAbsent || []).forEach(frag => {
    if (xml.indexOf(frag) !== -1) why.push("XML contains what it should not: " + frag);
  });

  return why;
}

function runGroup(title, cases, rules) {
  console.log("\n--- " + title + " ---");
  let passed = 0, pinned = 0;
  cases.forEach(tc => {
    const why = check(tc, rules);
    /* `awaiting: "E3b"` - the expectation was rederived (E2) against a format no
       emitter produces yet, so it MUST fail until that deliverable lands. Pinned
       rather than reverted, and bidirectional the way RT-02 and SN-01 are: the
       moment it passes, the pin has outlived its reason and the suite says so. */
    if (tc.awaiting) {
      if (why.length) { console.log("  ⏸ " + tc.id + ": " + tc.name + "  (awaiting " + tc.awaiting + ")"); pinned++; }
      else {
        console.log("  ✗ " + tc.id + ": " + tc.name);
        console.log("      passes now - " + tc.awaiting + " has landed; remove `awaiting` and its note");
        failures.push(tc.id);
      }
      return;
    }
    if (!why.length) {
      console.log("  ✓ " + tc.id + ": " + tc.name);
      passed++;
    } else {
      console.log("  ✗ " + tc.id + ": " + tc.name);
      why.forEach(w => console.log("      " + w));
      failures.push(tc.id);
    }
  });
  if (pinned) console.log("  (" + pinned + " pinned, awaiting a deliverable)");
  return passed + pinned;
}

console.log("=================================================");
console.log("   Glyph v" + G.VERSION + " Corpus Test Suite");
console.log("=================================================");

const rP = runGroup("Positive — parse clean", POSITIVE, { noFix:true });
const rI = runGroup("Incomplete — become <needs>, do not block", INCOMPLETE, { noFix:true });
const rN = runGroup("Invalid — require a `fix` diagnostic", INVALID, { requireFix:true });
const rR = runGroup("v1.8 regressions closed in v1.0.9", REGRESSION, { noFix:false });
const rL = runGroup("Long blocks — the engine must not break", LONG, { noFix:false });
const rT = runGroup("Templates — invocation expands the definition", TEMPLATES, { noFix:false });
const rTI = runGroup("Template inclusion — what a call writes reaches the expansion", INCLUSION, { noFix:false });
const rC = runGroup("Semantic rules — pair, order, precondition", RULE_CASES, { noFix:false });
const rK = runGroup("Template constraints — the shape a template promises", CONSTRAINTS, { noFix:false });
const rG = runGroup("Guard — rules must not break normal usage", POSITIVE_WITH_RULES, { noFix:true });

/* The placeholder bucket: each case's document, then both ways back. fromXML
   reads a <needs> inside a <placeholder> as source, so the XML must come back
   the same; fromAST must give the same document too. */
function runPlaceholder() {
  const n = runGroup("Placeholder — a command held by a hole reaches the XML", PLACEHOLDER, { noFix:true });
  let trips = 0;
  PLACEHOLDER.forEach(tc => {
    const o = tc.opts || {};
    const xml = G.toXML(tc.src, o);
    const viaXml = G.toXML(G.fromXML(xml, o).src, o), viaAst = G.toXML(G.fromAST(G.toAST(tc.src, o), o).src, o);
    if (viaXml === xml && viaAst === xml) { trips++; return; }
    console.log("  ✗ " + tc.id + ".trip: " + (viaXml !== xml ? "fromXML" : "fromAST") + " gives another document");
    failures.push(tc.id + ".trip");
  });
  console.log("  " + (trips === PLACEHOLDER.length ? "✓" : "✗") + " PH-trip: " + trips + "/" + PLACEHOLDER.length +
              " come back as the same document by both ways");
  return n + (trips === PLACEHOLDER.length ? 1 : 0);
}
const rPH = runPlaceholder();

/* The part bucket: the vocabulary first, then each case's document, then both
   ways back. */
function runPart() {
  const n = runGroup("Part — the slice of a block, restored", PART, { noFix:true });
  const pt = G.classify("pt"), part = G.classify("part");
  const tierWhy = pt.tier !== "struct" || pt.canonical !== "PT" ? "[pt is " + pt.tier + " " + pt.canonical
    : part.tier !== "struct" || part.canonical !== "PT" ? "[part is " + part.tier + " " + part.canonical
    : G.INSTR.PT ? "PT is still an instruction"
    : !G.NAMED_STRUCT.PT || !G.FRAMES.PT ? "PT asks for no name"
    : G.elName("PT", pt.tier, pt.gloss) !== "part" ? "the element is " + G.elName("PT", pt.tier, pt.gloss) : null;
  console.log("  " + (tierWhy ? "\u2717" : "\u2713") + " PA-tier: PT is the struct beside BLOCK and SECTION, [part and [pt read as it, and the element is <part>");
  if (tierWhy) { console.log("      " + tierWhy); failures.push("PA-tier"); }
  let trips = 0;
  PART.forEach(tc => {
    const o = tc.opts || {};
    const xml = G.toXML(tc.src, o);
    const viaXml = G.toXML(G.fromXML(xml, o).src, o), viaAst = G.toXML(G.fromAST(G.toAST(tc.src, o), o).src, o);
    if (viaXml === xml && viaAst === xml) { trips++; return; }
    console.log("  \u2717 " + tc.id + ".trip: " + (viaXml !== xml ? "fromXML" : "fromAST") + " gives another document");
    failures.push(tc.id + ".trip");
  });
  console.log("  " + (trips === PART.length ? "\u2713" : "\u2717") + " PA-trip: " + trips + "/" + PART.length +
              " come back as the same document by both ways");
  return n + (tierWhy ? 0 : 1) + (trips === PART.length ? 1 : 0);
}
const rPA = runPart();

/* ------------------------------------------------------------------ *
 * X — composition table (v1.1.0.0)
 *
 * These do not fit the case shape above: they assert about the VOCABULARY
 * as a whole, not about one input. The important one is X-01. Glossary and
 * engine drifted apart once already — twelve commands declared in the
 * glossary that the engine had never heard of, and half the composition
 * formulas silently unable to resolve. Nothing caught it because nothing
 * was comparing the two lists. Now something does.
 * ------------------------------------------------------------------ */

function runExpansionChecks() {
  console.log("\n--- Composition table — glossary and engine must agree ---");
  const X = [];
  const ok = (id, name, why) => {
    if (why) { console.log("  ✗ " + id + ": " + name); console.log("      " + why); failures.push(id); }
    else { console.log("  ✓ " + id + ": " + name); X.push(id); }
  };

  const store = require("../.guidelines/.sources/expansions.json");
  const opts = { expansions: store };

  // every command the parser knows, from every bucket that yields a canonical
  const vocab = new Set([
    ...Object.keys(G.INSTR), ...Object.keys(G.STRUCT), ...Object.keys(G.META)
  ]);
  const table = new Set(Object.keys(store.commands));

  const missing = [...vocab].filter(c => !table.has(c)).sort();
  ok("X-01a", "every command in the engine is in expansions.txt",
     missing.length ? missing.length + " missing from the table: " + missing.join(" ") : null);

  /* The reverse direction is not symmetric: MODE (OFF/ON) and the engine
     structures are declared in the table so formulas can name them, but they
     are not INSTR commands. Only real vocabulary has to round-trip. */
  const extra = [...table].filter(c =>
    !vocab.has(c) && !G.MODE[c] && !G.ALIAS[c]).sort();
  ok("X-01b", "every command in expansions.txt is in the engine",
     extra.length ? extra.length + " in the table with no entry in the engine: " + extra.join(" ") : null);

  ok("X-02", "atoms report species `atom` and depth 0",
     (G.speciesOf("CORE", opts) === "atom" && G.depthOf("CORE", opts) === 0)
       ? null : "CORE came out as " + G.speciesOf("CORE", opts) + "/" + G.depthOf("CORE", opts));

  ok("X-03", "composites report a formula and a depth above zero",
     (G.speciesOf("CRIT", opts) === "composite" && G.depthOf("CRIT", opts) > 0 &&
      /CMP/.test(G.formulaOf("CRIT", opts) || ""))
       ? null : "CRIT did not return a coherent formula/depth");

  const atoms = G.atomsOf("PROB", opts);
  ok("X-04", "a composite burns down to hieroglyphs only",
     (atoms && atoms.length && atoms.every(a => G.speciesOf(a, opts) === "atom"))
       ? null : "PROB did not reduce to atoms: " + JSON.stringify(atoms));

  ok("X-05", "an atom burns down to itself",
     JSON.stringify(G.atomsOf("CTX", opts)) === JSON.stringify(["CTX"])
       ? null : "CTX reduced to " + JSON.stringify(G.atomsOf("CTX", opts)));

  const ast = G.toAST("[crit'x']", opts);
  const node = ast.segments[0].body[0];
  ok("X-06", "the AST carries species and composition depth",
     (node.species === "composite" && node.compositionDepth === 2)
       ? null : "nó got " + node.species + "/" + node.compositionDepth);

  const bare = G.toAST("[crit'x']", {});
  ok("X-07", "with no store loaded, species is null and nothing breaks",
     (bare.segments[0].body[0].species == null) ? null : "species não got null sem store");

  /* v1.2.0.1 thinned the AST because 43% of every node was false/null/[] and
     nobody reads a 23 KB panel. v2.4.5.01 keeps the thinning and moves it: the
     AST is the source of truth now, so completeness outranks size on what is
     EXPORTED and the thinning belongs to the screen. Hence two named
     projections instead of a boolean, and `full` as the default — a payload
     that must be diffed or read back cannot afford a field's absence to mean
     six different things. */
  const lean = G.toAST("[crit'x']", { ...opts, projection: "panel" });
  const verbose = G.toAST("[crit'x']", opts);
  const leanNode = lean.segments[0].body[0];
  ok("X-08", "the panel projection carries no empty fields",
     (!("isAlias" in leanNode) && !("autoClosed" in leanNode) && !("suggestion" in leanNode))
       ? null : "empties left: " + JSON.stringify(Object.keys(leanNode)));
  ok("X-09", "whatever says something is still there",
     (leanNode.canonical === "CRIT" && leanNode.gloss && leanNode.species === "composite")
       ? null : "dropped a field with content: " + JSON.stringify(leanNode));
  ok("X-10", "the full projection is the whole shape, and is the default",
     ("isAlias" in verbose.segments[0].body[0] &&
      JSON.stringify(verbose).length > JSON.stringify(lean).length &&
      verbose.projection === "full" && lean.projection === "panel" &&
      G.toAST("[crit'x']", { ...opts, verbose: true }).projection === "full")
       ? null : "verbose did not bring the fields back");

  /* v1.2.0.1 — `describe` carries the semantics into the message, so whoever
     reads the XML does not need the vocabulary loaded. Off by default: it
     changes the deliverable. */
  const plain = G.toXML("[scru'x']", opts);
  const rich = G.toXML("[scru'x']", { ...opts, describe: true });
  ok("X-11", "`describe` is off by default",
     (!/means=/.test(plain) && !/made-of=/.test(plain)) ? null : "describe leaked into the plain XML");
  ok("X-12", "with `describe`, a composite carries what it is made of",
     (/means="[^"]+"/.test(rich) && /made-of="[a-z ]+"/.test(rich))
       ? null : "means/made-of missing on <scrutinise>");
  ok("X-13", "a hieroglyph gets no `made-of` — it does not decompose",
     !/made-of=/.test(G.toXML("[ctx'x']", { ...opts, describe: true }))
       ? null : "atom came with made-of");

  /* v1.2.1.0 — as definições do GLOSSARY.md dentro do motor. Sem elas o
     `means` repetia o rótulo em inglês (`means="Review"` em `<review>`) e os
     88 hieróglifos, que são o que NÃO decompõe, nada tinham a dizer de si. */
  const semDef = Object.keys(store.commands).filter(c => !store.commands[c].def).sort();
  ok("X-14", "every command has a definition from the glossary",
     semDef.length ? semDef.length + " without def: " + semDef.join(" ") : null);

  const atomRich = G.toXML("[ctx'x']", { ...opts, describe: true });
  ok("X-15", "`means` carries the definition, not the English label",
     (/means="Declared scope\."/.test(atomRich) && !/means="Context"/.test(atomRich))
       ? null : "means did not carry the glossary definition");

  ok("X-16", "a hieroglyph explains itself with nothing to be made of",
     (G.defOf("HGH", opts) && !G.formulaOf("HGH", opts))
       ? null : "HGH lost its def or gained a formula");

  return X.length;
}
const rX = runExpansionChecks();

/* ------------------------------------------------------------------ *
 * H — .hgml, the atomic burn (v1.1.1.0)
 *
 * The oracle is the format itself: .hgml is valid Glyph, so the output can
 * be re-parsed and checked against two invariants that need no hand-written
 * expectation per case — every tag is an atom, and nothing became `fix`.
 * That is a stronger test than any table of expected strings, and it is the
 * reason the format reuses the grammar instead of inventing one.
 * ------------------------------------------------------------------ */

function runHgmlChecks() {
  console.log("\n--- .hgml — the atomic burn ---");
  const H = [];
  const ok = (id, name, why) => {
    if (why) { console.log("  ✗ " + id + ": " + name); console.log("      " + why); failures.push(id); }
    else { console.log("  ✓ " + id + ": " + name); H.push(id); }
  };

  const store = require("../.guidelines/.sources/expansions.json");
  const opts = { expansions: store };

  /** re-parses .hgml and reports what survived */
  const reburn = src => {
    const out = G.toHGML(src, opts);
    const re = G.parse(out, opts);
    const cmds = [];
    const lits = [];
    re.segments.forEach(s => G.walk(s.children, n => {
      if (n.canonical) cmds.push(n.canonical);
      if (n.literal) lits.push(n.v);
    }));
    return {
      out, cmds, lits,
      fix: re.gaps.filter(g => g.sev === "fix").map(g => g.code),
      nonAtom: [...new Set(cmds.filter(c => G.speciesOf(c, opts) !== "atom"))]
    };
  };

  const crit = reburn("[crit'o parser']");
  ok("H-01", "a composite reduces to hieroglyphs only",
     crit.nonAtom.length ? "left over: " + crit.nonAtom.join(",") : null);
  ok("H-02", "the output re-parses with no `fix`",
     crit.fix.length ? crit.fix.join(",") : null);
  ok("H-03", "what the human wrote survives the burn",
     crit.lits.includes("o parser") ? null : "literal lost: " + JSON.stringify(crit.lits));
  ok("H-04", "every tag comes out in closed form `[x[/x]`",
     /\[cmp\b/.test(crit.out) && /\[\/cmp\]/.test(crit.out)
       ? null : "no open/close pair on cmp");

  const atom = reburn("[ctx'api/pedidos.py']");
  ok("H-05", "a hieroglyph passes through untouched",
     JSON.stringify(atom.cmds) === JSON.stringify(["CTX"])
       ? null : "got " + JSON.stringify(atom.cmds));

  const once = G.toHGML("[crit'x'][prob'y']", opts);
  ok("H-06", "burning the burnt changes nothing",
     G.toHGML(once, opts) === once ? null : "the second burn differed");

  ok("H-07", "with no store it warns instead of breaking",
     /^#/.test(G.toHGML("[crit'x']", {})) ? null : "did not return the warning");

  /* The burn is an EXPANSION: this pins the order of magnitude so a silent
     regression to shallow output gets noticed. */
  const hyp = reburn("[hyp'o banco responde']");
  ok("H-08", "HYP, the deepest, reduces fully (~97 hieroglyphs)",
     (!hyp.nonAtom.length && !hyp.fix.length && hyp.cmds.length > 80)
       ? null : "sobrou " + hyp.nonAtom.join(",") + " / " + hyp.cmds.length + " tags");

  /* Two spellings the grammar cannot read inside brackets, kept OUT of the
     table by this case: `R:` (segment-level punctuation — `[R:` parses as a
     command named R) and `[LOGIC…]` (the lexer claims it as a calculation
     block and wants `[/logic]`). SCRU carried the first and QST the second
     until 2026-09, when a client kit re-read its own burns and six of
     fifty-one Orders failed on exactly those two. Both were data. Pinned at
     zero: a formula that brings either back moves the count, and this fails. */
  const KNOWN = [];
  const failing = Object.keys(store.commands).filter(c => {
    if (store.commands[c].species !== "composite") return false;
    const r = reburn("[" + c.toLowerCase() + "'x']");
    return r.fix.length || r.nonAtom.length;
  }).sort();
  ok("H-09", "every composite burns and re-reads clean — 32 of 32",
     JSON.stringify(failing) === JSON.stringify(KNOWN)
       ? null : "expected " + JSON.stringify(KNOWN) + ", got " + JSON.stringify(failing));

  /* the pattern layer — L6a. The .hgml had no consumer, and T26 says a format
     without one is a format whose consumer has not been built yet. This is it:
     co-occurrence in the BURNT form maps to one richer element, matched over
     atoms so it is invariant to which surface synonym the author typed. The
     atoms fuse when they work on one subject (decided 2026-09-27), so the two
     commands here are about one thing, and SCRU reaches DIST through its
     formula. */
  const blendSrc = "[in[rev`o fluxo`][scru`o fluxo`]]";
  const BLEND_OPTS = { expansions: require("../.guidelines/.sources/expansions.json"), rules: RULESTORE };
  const blended = G.toHGML(blendSrc, BLEND_OPTS);
  ok("H-10", "a blend folds co-occurring atoms into one element",
     /\[heavyreview/.test(blended) && /'o fluxo'/.test(blended)
       ? null : "did not fire, or lost a literal: " + blended.slice(0, 120));

  /* the trap HGML_PLAN names: an invented element that cannot say what it means
     has moved the interpretation problem, not solved it */
  ok("H-11", "the burn declares every pattern it applied, with its meaning",
     /^# patterns applied to this burn:/m.test(blended) &&
     /heavyreview  <- REV \+ DIST  one deep review/.test(blended)
       ? null : "the invented element does not explain itself");

  /* found in the field, 2026-09: nine Orders in a client template re-read their
     own burn as `[heavy` — the emit carried a hyphen, and `-` is the chain
     operator. A burn that names an element the lexer cannot read back, or that
     the vocabulary cannot place, is not a burn the engine can consume. */
  ok("H-10b", "a fired blend re-parses clean, as a known name",
     (function () {
       const h = G.toHGML("[rev'x'],[dist'x']", BLEND_OPTS);
       const g = (G.parse(h, { rules: RULESTORE }).gaps || []).filter(x => x.sev === "fix");
       const cl = G.classify("heavyreview", { rules: RULESTORE });
       return !g.length && cl.tier === "blend" ? null
            : "fix-level on re-parse: " + g.map(x => x.code).join(",") + " | tier " + cl.tier;
     })());

  /* `scope: "sameTarget"` checks the target (decided 2026-09-27): REV of one
     thing beside DIST of another are two acts, and burn as two commands; the
     field intake of 2026-09 found them fused */
  ok("H-10c", "a blend fuses only atoms that work on one subject",
     (function () {
       const apart = G.toHGML("[rev'x'],[dist'y']", BLEND_OPTS);
       const via = G.toHGML("[rev'x'],[scru'y']", BLEND_OPTS);
       return !/heavyreview/.test(apart) && /^\[rev$/m.test(apart) && /^\[dist$/m.test(apart) && !/heavyreview/.test(via) ? null
            : "different subjects fused: " + JSON.stringify(apart.slice(0, 160));
     })());

  ok("H-12", "a blend with no `means` is refused at compile time",
     (function () {
       const store = JSON.parse(JSON.stringify(RULESTORE));
       store.rules.push({ id:"no-means", kind:"blend", when:["REV","DIST"], emit:"x" });
       const out = G.toHGML(blendSrc, { expansions:require("../.guidelines/.sources/expansions.json"), rules:store });
       return /\[x/.test(out) ? "it emitted an element that cannot say what it means" : null;
     })());

  /* H-13 -- the burn said more than the source did.
     [CRIT[CTX]] burnt to `[cmp [ctx] [ctx] ...]`: the author's operand plus the
     one CRIT's own formula produces. The document asserted the context is
     consulted twice, which the source never said -- the glyphs said A and the
     hieroglyphs said B. The `uniq` half of the made-of rule, applied where
     operands are injected into a burnt formula. */
  {
    const one = G.toHGML("[CRIT[CTX]]", opts);
    const ctxAtTop = one.split("\n").filter(l => l === "  [ctx[/ctx]").length;
    ok("H-13", "an operand the formula also produces is written once, not twice",
       ctxAtTop === 1 ? null
         : "[ctx] appears " + ctxAtTop + " times at the top level of CRIT's burn");
  }

  /* H-14 -- and the fix must not flatten order, because order is meaning.
     GLOSSARY 0.1 changed on 2026-09-05: `,` carries order, so [rmbr'X'] and
     [rmbr[get[ctx]]'X'] are different statements and must stay different. */
  ok("H-14", "deduplication does not collapse two orders into one",
     G.toHGML("[rmbr`X`]", opts) !== G.toHGML("[rmbr[get[ctx]]`X`]", opts) ? null
       : "the two orders now burn the same, which trades a duplication for a different lie");

  /* H-15 -- a hole's name burnt as a command (EMS-002 ORD-0035, issue #12).
     `[ph-x`q`]` burnt to `[ph [x[/x] 'q' [/ph]`, and the reread read `x` as
     an unknown command, so the burn of an Order Matrix never re-read clean.
     The head line carries the name, lowercase as the engine writes it
     everywhere (the Regent, 2026-11-20), and the reread asks what the
     source asks. */
  {
    const src = "[ph-MyName`q`]";
    const h = G.toHGML(src, opts);
    const needs = s => (G.toXML(s, opts).match(/<needs[^>]*>[^<]*<\/needs>/g) || []).join(" ");
    const re = reburn(src);
    ok("H-15", "a hole keeps its name through the burn, on the head line",
       /^\[ph-myname$/m.test(h) && !re.fix.length && needs(h) === needs(src) &&
       needs(src) === '<needs slot="myname">q</needs>' ? null
         : "burnt " + JSON.stringify(h) + ", reread fix " + re.fix.join(",") +
           ", needs " + needs(src) + " -> " + needs(h));
  }

  /* H-16 -- what H-02 asks of one composite, asked of every declared source:
     its burn re-reads with no `fix` the source itself does not carry. H-09
     checked the 32 composites and nothing else, which is how a hole's name
     burnt as a command lived through every check. KNOWN are the burns that
     still do not re-read clean, each for its own reason: the raw fence and
     the logic block burn without what they hold. A burn that breaks moves
     the list, and so does one that is fixed. */
  {
    const KNOWN = ["OC-12", "R-04"];
    const DECLARED = [].concat(POSITIVE, INCOMPLETE, INVALID, REGRESSION, LONG,
                               TEMPLATES, CONSTRAINTS, RULE_CASES, ORACLE_COVERAGE);
    const REPO_OPTS = { templates: TPL.templates, rules: RULESTORE, expansions: store };
    let burns = 0;
    const failing = [];
    DECLARED.forEach(c => {
      if (!c || !c.id || typeof c.src !== "string") return;
      const O = c.opts ? { ...REPO_OPTS, ...c.opts } : REPO_OPTS;
      let h;
      try { h = G.toHGML(c.src, O); } catch (e) { return; }
      if (/^#/.test(h)) return;
      burns++;
      const own = new Set(G.parse(c.src, O).gaps.filter(g => g.sev === "fix").map(g => g.code));
      if (G.parse(h, O).gaps.some(g => g.sev === "fix" && !own.has(g.code))) failing.push(c.id);
    });
    failing.sort();
    ok("H-16", "every declared burn re-reads with no `fix` its source lacks — " +
               (burns - KNOWN.length) + " of " + burns,
       JSON.stringify(failing) === JSON.stringify(KNOWN) ? null
         : "expected " + JSON.stringify(KNOWN) + ", got " + JSON.stringify(failing));
  }

  return H.length;
}
const rH = runHgmlChecks();

/* ------------------------------------------------------------------ *
 * F — fromXML, the inverse (v1.4.0.0)
 *
 * The oracle is the same one the burn uses, turned around: the XML is
 * regenerated from the reconstructed source and compared against the XML
 * it came from. String equality on the SOURCE is the wrong test — aliases
 * normalise ([rw → [rwk), positional template fills come back named, and
 * `;;` moves to the end of its segment. All of those are the same message.
 * Equality on the XML is the real invariant, because the XML is what the
 * deliverable is.
 * ------------------------------------------------------------------ */

function runFromXmlChecks() {
  console.log("\n--- fromXML — the inverse ---");
  const F = [];
  const ok = (id, name, why) => {
    const pin = awaitCheck(id, why);
    if (pin) { console.log(pin.line); if (pin.pass) F.push(id); else failures.push(id); return; }
    if (why) { console.log("  ✗ " + id + ": " + name); console.log("      " + why); failures.push(id); }
    else { console.log("  ✓ " + id + ": " + name); F.push(id); }
  };

  const opts = { expansions: require("../.guidelines/.sources/expansions.json") };

  /** src → xml → src → xml, and the two XMLs must agree */
  const trip = src => {
    const x1 = G.toXML(src, opts);
    const back = G.fromXML(x1, opts);
    const x2 = G.toXML(back.src, opts);
    return { x1, x2, back, stable: x1 === x2 };
  };

  const crit = trip("[crit'o parser']");
  ok("F-01", "a command with a literal survives the round trip",
     crit.stable && /o parser/.test(crit.back.src) ? null
       : "unstable, or the literal was lost: " + JSON.stringify(crit.back.src));

  /* <needs> is written in three shapes and only one of them is source. The
     FRAMES filler must come back as nothing and be REGENERATED — writing it
     back would turn the engine's question into the human's answer. */
  const needs = trip("[ins]");
  ok("F-02", "a synthetic <needs> regenerates instead of becoming an answer",
     needs.stable && /<needs>what to do<\/needs>/.test(needs.x2) &&
     !/what to do/.test(needs.back.src)
       ? null : "the filler leaked into the source: " + JSON.stringify(needs.back.src));

  const hole = trip("[--t=[ph-x`a pergunta`]]");
  const holeRe = G.parse(hole.back.src, opts);
  let phNames = [];
  holeRe.segments.forEach(s => G.walk(s.children, n => {
    if (n.slotName) phNames.push(String(n.raw));
  }));
  ok("F-03", "a real [ph- hole keeps its name and its question",
     hole.stable && phNames.indexOf("x") !== -1 ? null
       : "hole lost: " + JSON.stringify(hole.back.src) + " names=" + JSON.stringify(phNames));

  const multi = trip("[ins'x'];[=[ctx'y']");
  ok("F-04", "segments, chaining and moods keep their shape",
     multi.stable && /continues="previous"/.test(multi.x2) ? null
       : "chain lost: " + JSON.stringify(multi.back.src));

  const mood = trip("/frs/[crit'venceu']");
  ok("F-05", "a mood comes back as the emotion that wrote it",
     mood.stable && /^\/frs\//.test(mood.back.src) ? null
       : "mood lost: " + JSON.stringify(mood.back.src));

  /* <block> is written by the segment wrapper AND by the STRUCT command.
     Only position plus `once` separate them; get this wrong and a nested
     [block silently becomes an extra segment, or vice versa. */
  const blk = trip("[crit[block'nested']]");
  const blkRe = G.parse(blk.back.src, opts);
  let sawBlock = false;
  blkRe.segments.forEach(s => G.walk(s.children, n => { if (n.canonical === "BLOCK") sawBlock = true; }));
  ok("F-06", "a nested [block stays a command, not a segment",
     blk.stable && sawBlock && blkRe.segments.length === 1 ? null
       : "segments=" + blkRe.segments.length + " sawBlock=" + sawBlock);

  const lg = trip("[go[logic-dano]\ntier = pc[attr/4] <5\nroll = 4d6kh3\n[/logic]]");
  ok("F-07", "<logic> rebuilds from the authored <source>, not from <reads>",
     lg.stable && /4d6kh3/.test(lg.back.src) ? null
       : "logic lost: " + JSON.stringify(lg.back.src));

  const unk = trip("[zzzz'x']");
  ok("F-08", "an unknown command stays unknown instead of vanishing",
     unk.stable && /zzzz/.test(unk.back.src) ? null
       : "unresolved lost: " + JSON.stringify(unk.back.src));

  /* The pin, inverted (2026-10-26). [tpl:name'…'] and [--name…] emitted the
     same <template name="…">, and the invocation was the reading. With the
     colon retired, `name` is the call's alone: the command TPL writes a
     <template> with no name, and it comes back as [tpl with its literals —
     the colon form's included — never as a [-- invocation. */
  const tplColon = trip("[crit[tpl:somename'body text']]");
  const tplLit = trip("[crit[tpl'somename''body text']]");
  ok("F-09", "<template> with no name comes back as [tpl, never as a [-- invocation",
     /\[--/.test(tplColon.back.src) || /\[--/.test(tplLit.back.src)
       ? "came back as an invocation: " + JSON.stringify(tplColon.back.src)
       : !tplLit.stable || tplLit.back.src !== "[crit[tpl'somename''body text']]" ? "[tpl'…' moved: " + JSON.stringify(tplLit.back.src)
       : tplColon.x1 !== tplLit.x1 ? "the colon form emits another document than its literals" : null);

  /* A standing guard: editing the vocabulary must not introduce two
     different commands that kebab to one element name. */
  ok("F-10", "no two commands collapse to the same element name",
     G.glossCollisions.length === 0 ? null
       : "collisions: " + JSON.stringify(G.glossCollisions));

  const junk = G.fromXML("<glyph><block once=\"true\"><criticise>");
  ok("F-11", "malformed xml answers with diagnostics, never an exception",
     junk.diag.some(d => d.sev === "fix") ? null : "no fix-level diagnostic was raised");

  const notXml = G.fromXML("isto nao e xml nenhum");
  ok("F-12", "input that is not this engine's xml is refused cleanly",
     notXml.src === "" && notXml.diag.some(d => d.code === "NoGlyphRoot")
       ? null : "expected NoGlyphRoot, got " + JSON.stringify(notXml.diag));

  /* ---- the chain operator, from OPERATOR_TARGET §8.1 -------------------
     Every one of these forbids a specific way the operator can go back to
     being unrecoverable. The bucket had no extend case at all before, which
     is why the inverse could break and still read 12/12. */

  const fab = trip("[in[rtnl-go`cover X`]]");
  ok("F-13", "an extend does not fabricate a <needs> on the way back",
     fab.stable && !/what to execute/.test(fab.x1) && !/what to execute/.test(fab.x2)
       ? null : "fabricated: " + JSON.stringify(fab.back.src));

  const ext = trip("[a-b-c]"), itm = trip("[a-b,c]");
  ok("F-14", "extend and item stay distinct through the round trip",
     ext.stable && itm.stable && ext.x1 !== itm.x1 ? null
       : "collapsed: " + JSON.stringify(ext.back.src) + " vs " + JSON.stringify(itm.back.src));

  const brk = trip("[in-[rwk]]");
  ok("F-15", "chain does not leak onto a bracketed child",
     brk.stable && !/<rework[^>]*chain=/.test(brk.x1) && /<needs>what to rework<\/needs>/.test(brk.x1)
       ? null : "leaked, or the <needs> is missing: " + brk.x1.replace(/\s+/g, " "));

  ok("F-16", "`-[` is a synonym of `[`",
     G.toXML("[in-[rwk]]", opts) === G.toXML("[in[rwk]]", opts) ? null
       : "the two forms diverged");

  const germ = trip("[--germinate]");
  ok("F-17", "chain never reaches a placeholder name",
     !/<needs[^>]*chain=/.test(germ.x1) ? null : "chain on a <needs slot>");

  const kids = G.fromXML('<glyph-package engine="' + G.VERSION + '"><schema/><block once="true"><instruction>' +
    '<chain><rework><user-input>x</user-input></rework></chain>' +
    '</instruction></block></glyph-package>', opts);
  ok("F-18", "a chain element with children is named, not silently repaired",
     (kids.diag || []).some(d => d.code === "XmlChainHasChildren" && d.sev === "fix") ? null
       : "no XmlChainHasChildren at fix");

  const first = G.fromXML('<glyph-package engine="' + G.VERSION + '"><schema/><block once="true"><instruction>' +
    '<chain><rework chain="item"/><format/></chain>' +
    '</instruction></block></glyph-package>', opts);
  ok("F-19", "a run starting with `,` is promoted and reported",
     (first.diag || []).some(d => d.code === "XmlChainStartsWithItem" && d.sev === "fix") &&
     G.parse(first.src, opts).gaps.every(g => g.sev !== "fix")
       ? null : "not reported, or the reconstruction is not valid Glyph: " + JSON.stringify(first.src));

  const edit = G.toXML("[ins-alw,nev]", opts);
  ok("F-20", "force=\"editorial\" keeps its place beside chain",
     /<chain>\s*<always force="editorial" origin="root-always"\/>/.test(edit) ? null
       : "attribute order or presence changed: " + edit.replace(/\s+/g, " "));

  const seg = trip("[in-rwk;[in-fmt]");
  ok("F-21", "a chain does not cross a segment boundary",
     seg.stable && (seg.x1.match(/<block once="true">/g) || []).length === 2 &&
     !/<instruction[^>]*chain=/.test(seg.x1)
       ? null : "the chain crossed the `;`: " + seg.x1.replace(/\s+/g, " "));

  const bareUnk = trip("[in-zzz]");
  ok("F-22", "an unknown bare tag keeps its chain",
     bareUnk.stable && /<chain>\s*<unresolved tag="zzz"\/>/.test(bareUnk.x1) ? null
       : "lost: " + bareUnk.x1.replace(/\s+/g, " "));

  const emo = trip("/eth/[crit'x']");
  ok("F-23", "the inverse writes the slash spelling, never the backslash",
     emo.stable && /\/eth\//.test(emo.back.src) && emo.back.src.indexOf("\\") === -1
       ? null : "the abandoned spelling came back: " + JSON.stringify(emo.back.src));

  /* A mood colours its whole segment, a return segment as well (XML_REFERENCE
     §6): wherever `/eth/` is written in it, it is the block's first child,
     ahead of <user-expectative>, and both ways back write it again, with `r-`
     apart from the mood header so the `r` is not read as one more mood code. */
  const moodBack = ["r- [ctx'x']/eth/", "/eth/ r- [ctx'x']", "[ctx'x'] /eth/ r-", "[ctx'x'/eth/] r-", "r- /eth/",
                    "/eth/prd/hop/ R: [ctx'x']"].map(src => {
    const t = trip(src), viaAst = G.fromAST(G.toAST(src, opts), opts);
    const first = /<block once="true">\s*<mood dominant="enthusiasm"( also="pride,hope")?\/>\s*<user-expectative /.test(t.x1);
    return first && t.stable && /^\/eth\/(prd\/hop\/)? r-/.test(t.back.src) &&
           G.toXML(viaAst.src, opts) === t.x1 ? null : src + " → " + t.x1.replace(/\s+/g, " ") + " ← " + JSON.stringify(t.back.src);
  }).filter(Boolean);
  ok("F-24", "a mood in a return segment reaches <mood>, and comes back",
     moodBack.length ? moodBack.join("; ") : null);

  /* the way back writes the space a name needs: prose right after a command's
     name, or after a mood header, would otherwise merge with it — `[ctx foo]`
     came back as `[ctxfoo]`, a known command turned unknown (EMS-002, the
     inclusion of 2026-10-25) */
  const glued = ["[ctx foo]", "[ctx rd]", "[ctx foo bar]", "[ctx foo[sum]]", "[ctx-crit foo]", "/eth/ prose [ctx]", "[in[ctx] note]"]
    .map(s => [s, G.fromAST(G.toAST(s, opts), opts).src])
    .filter(([s, b]) => G.toXML(b, opts) !== G.toXML(s, opts));
  ok("F-25", "fromAST keeps the space a name needs from the prose after it",
     glued.length ? glued.map(([s, b]) => s + " came back as " + b).join("; ") : null);

  /* the way back invents nothing and glues nothing (EMS-002 ORD-0030): a hole
     with no question came back with "sem resposta" as its question, and a fill
     carrying prose came back with the prose glued to the hole's name */
  const TOPTS = { templates: TPL.templates, expansions: opts.expansions };
  const invented = ["[ph-x]", "[ph-x[crit'h']]", "[in[ph-alvo]]"]
    .map(s => [s, G.fromXML(G.toXML(s, opts), opts).src]).filter(([, b]) => /sem resposta/.test(b));
  const fill = "[--reinforce[ph-rule plain]'b']", fillBack = G.fromAST(G.toAST(fill, TOPTS), TOPTS).src;
  ok("F-26", "the way back invents no question and glues no prose to a hole's name",
     invented.length ? invented.map(([s, b]) => s + " came back as " + b).join("; ")
       : G.toXML(fillBack, TOPTS) !== G.toXML(fill, TOPTS) ? fill + " came back as " + fillBack : null);

  return F.length;
}
const rF = runFromXmlChecks();

/* ------------------------------------------------------------------ *
 * D — XML_REFERENCE.md, kept honest (v1.3.4.00)
 *
 * A reference nobody tests goes stale in silence. The draft this file was
 * reconciled from still listed [BASE] as a command two versions after the
 * glossary made it a keyword — nothing was there to notice. These checks
 * read the reference's own tables and hold every row against the emitter,
 * the same way X-01/X-14 hold GLOSSARY.md against the vocabulary.
 * ------------------------------------------------------------------ */

function runReferenceChecks() {
  console.log("\n--- XML_REFERENCE.md — the doc against the engine ---");
  const D = [];
  const ok = (id, name, why) => {
    if (why) { console.log("  ✗ " + id + ": " + name); console.log("      " + why); failures.push(id); }
    else { console.log("  ✓ " + id + ": " + name); D.push(id); }
  };

  const fs = require("fs");
  const path = require("path");
  const refPath = path.resolve(__dirname, "../.guidelines/.sources/XML_REFERENCE.md");
  let md = "";
  try { md = fs.readFileSync(refPath, "utf8"); }
  catch (e) { ok("D-01", "the reference exists", "XML_REFERENCE.md not found"); return D.length; }
  ok("D-01", "the reference exists", null);

  /* every `[x` | `<y>` row in the vocabulary tables */
  const rows = [];
  const re = /^\|\s*`\[([a-z0-9_.-]+)`\s*\|\s*`<([a-z0-9-]+)>`\s*\|/gm;
  let m;
  while ((m = re.exec(md))) rows.push({ bracket: m[1], element: m[2] });

  ok("D-02", "the vocabulary tables were found and parsed",
     rows.length > 100 ? null : "only " + rows.length + " rows parsed — the table shape changed");

  /* the load-bearing one: every documented element is what the engine emits */
  const wrong = [];
  rows.forEach(r => {
    const cl = G.classify(r.bracket, {});
    if (cl.tier === "unknown") { wrong.push(r.bracket + ": not in the vocabulary at all"); return; }
    const el = G.elName(cl.canonical, cl.tier, cl.gloss);
    if (el !== r.element) wrong.push(r.bracket + ": doc says <" + r.element + ">, engine emits <" + el + ">");
  });
  ok("D-03", "every documented bracket→element pair matches the emitter",
     wrong.length ? wrong.slice(0, 6).join(" | ") + (wrong.length > 6 ? " (+" + (wrong.length - 6) + " more)" : "") : null);

  /* the reverse gap: a command in the engine that the reference never mentions */
  const documented = {};
  rows.forEach(r => { documented[G.classify(r.bracket, {}).canonical] = 1; });
  const undocumented = []
    .concat(Object.keys(G.INSTR), Object.keys(G.STRUCT), Object.keys(G.META))
    .filter(c => !documented[c]);
  ok("D-04", "no command in the engine is missing from the reference",
     undocumented.length ? "undocumented: " + undocumented.join(", ") : null);

  /* aliases must not be listed as elements of their own — the reference says
     so in §2, and a row claiming otherwise would contradict its own rule */
  const aliasRows = rows.filter(r => G.ALIAS[r.bracket.toUpperCase()]);
  ok("D-05", "no alias is documented as an element in its own right",
     aliasRows.length ? aliasRows.map(r => r.bracket).join(", ") : null);

  /* BASE is the specific stale row that motivated these checks: the glossary
     made it a keyword and the draft kept calling it a command */
  ok("D-06", "BASE is not documented as a command (GLOSSARY.md §0.2)",
     rows.some(r => r.bracket === "base") ? "the reference lists [base as a command again" : null);

  /* §4 — operators and delimiters. D-03 and D-04 only ever looked at the
     vocabulary tables, so §4 is the one table in the reference that nothing
     asserted. That blind spot is why `/` could be documented as an operator
     while the engine dropped it into <off>, and why the C-01 resolution could
     reach glyph-grammar.ebnf and stop there.

     A token check would not catch it: the lexer DOES emit a `divide` token.
     What fails is the documented behaviour, so each row gets a probe and an
     expectation. `expect` is what the reference promises; when it does not
     hold, the row and the engine disagree and one of them is wrong. */
  const SECTION4 = [
    { id: "4-01", src: "[ins'x'][ins`y`]",
      expect: x => /<user-input>x<\/user-input>/.test(x) && /<user-input>y<\/user-input>/.test(x) },
    { id: "4-02", src: "[ins'a','b']",
      expect: x => /<instruction>\s*<user-input>a<\/user-input>\s*<user-input>b<\/user-input>/.test(x) },
    { id: "4-03", src: "[ins'a'];[ins'b']",
      expect: x => (x.match(/<block /g) || []).length === 2 },
    { id: "4-04", src: "[ins'a'];;[ins'b']",       expect: x => /<break\/>/.test(x) },
    { id: "4-05", src: "[ins'a'];[=[ins'b']",      expect: x => /continues="previous"/.test(x) },
    { id: "4-06", src: "[in-rwk]",
      /* rederived for glyph-package (E2, late): a run of one is still a run */
      expect: x => /<instruction>\s*<chain>\s*<rework\/>\s*<\/chain>\s*<\/instruction>/.test(x) },
    /* the link after the operand, a space or a `]` (2026-10-25: a known
       command never vanishes) */
    { id: "4-16", src: "[ctx'x'-crit]",
      expect: x => /<context>\s*<user-input>x<\/user-input>\s*<chain>\s*<criticise\/>\s*<\/chain>\s*<\/context>/.test(x) &&
                   G.toXML("[ctx -crit]", WITH_BOTH) === G.toXML("[ctx-crit]", WITH_BOTH) &&
                   /<\/context>\s*<chain>\s*<criticise\/>\s*<\/chain>\s*<\/block>/.test(G.toXML("[ctx]-crit", WITH_BOTH)) },
    { id: "4-07", src: "[in-rwk,ctx]",
      /* rederived for glyph-package (E2): the run is wrapped and the attribute
         does not survive it, position carrying the operator - PACKAGE_TARGET.md
         3.1 and 3.2. This is the ONLY forward vector in the corpus exercising a
         chain of more than one member. */
      expect: x => /<instruction>\s*<chain>\s*<rework origin="root-rework"\/>\s*<context origin="rework-item-01"\/>\s*<\/chain>\s*<\/instruction>/.test(x) },
    /* 4-08 was the `/` divide row. It is gone from the reference because it is
       gone from the grammar (C-01) and now from the engine; the refusal that
       replaced it lives in bucket N, where a malformed construct belongs. */
    { id: "4-09", src: "[off]hello [ins'x'][on]", expect: x => /<off>hello \[ins'x'\]<\/off>/.test(x) },
    /* the row added by EMS-002 ORD-0024: an [on] with no [off] open is the
       command ON written closed */
    { id: "4-15", src: "[on]x", expect: x => /<mode-on\/>\s*<off>x<\/off>/.test(x) },
    /* the two rows added on 2026-09-05: `,` between bracketed siblings, and
       the verbatim fence. D-08 requires a probe per documented row, which is
       what keeps §4 from drifting away from the engine. */
    { id: "4-13", src: "[simp`X`],[core]",
      expect: x => /<holds>/.test(x) && x.indexOf("join=") === -1 },
    { id: "4-14", src: "[raw][a[b]][/raw]",
      expect: x => /<raw>\[a\[b\]\]<\/raw>/.test(x) },
    { id: "4-10", src: "[ins'a']r-'a list'",       expect: x => /<user-expectative expects="/.test(x) },
    { id: "4-11", src: "[logic]let a = 1[/logic]",
      expect: x => /<logic>/.test(x) && /<rule kind="/.test(x) },
    /* the row reads "*not applicable* (§1)" because auto-close maps to no
       operator of its own — but the behaviour is testable and this is the case
       GLYPH-COMO-COMECAR named explicitly, so it gets a probe rather than an
       exemption: an unclosed source must emit what the closed one emits */
    { id: "4-12", src: "[in[rwk]",
      expect: x => x === G.toXML("[in[rwk]]", WITH_BOTH) }
  ];

  const broken = [];
  SECTION4.forEach(p => {
    let xml = "";
    try { xml = G.toXML(p.src, WITH_BOTH); }
    catch (e) { broken.push(p.id + ": threw — " + e.message); return; }
    const holds = p.expect(xml);
    if (p.awaiting) {
      /* same pin as runGroup: rederived ahead of the emitter, unpinned the
         moment it starts holding */
      if (holds) broken.push(p.id + ": passes now - " + p.awaiting +
                             " has landed; remove `awaiting` and its note");
      return;
    }
    if (!holds)
      broken.push(p.id + " (" + p.src + "): the engine does not do what §4 documents"
                  + (/<off>/.test(xml) ? " — it fell into <off>, which is the documented behaviour of a DIFFERENT row" : ""));
  });
  ok("D-07", "every operator documented in §4 behaves as documented",
     broken.length ? broken.join(" | ") : null);

  /* the reverse gap, the same shape as D-04: a §4 row nobody probes is a row
     that can go stale in silence, which is the defect this check exists for */
  const s4 = md.split(/^## 4\. /m)[1];
  const s4rows = s4 ? (s4.split(/^## /m)[0].match(/^\|(?!\s*-)(?!\s*Bracket).*\|$/gm) || []) : [];
  /* §11 — the failure section. It was written after three defects had lived
     for versions in the space where it should have been: the document had no
     place to state what a malformed construct produces, so nothing written
     here could contradict an engine that fabricated one. Prose alone would
     re-create that, so §11.3 is held to the engine exactly as §7 is by D-03. */
  const REFUSALS = [
    { code: "SlashInChain",           run: () => G.parse("[in-rwk/ctx]", WITH_BOTH).gaps },
    { code: "BackslashMood",          run: () => G.parse("\\eth\\[ins`x`]", WITH_BOTH).gaps },
    { code: "UnknownEmotion",         run: () => G.parse("/eth/xyz/[ins`x`]", WITH_BOTH).gaps },
    { code: "XmlChainHasChildren",    run: () => G.fromXML('<glyph-package engine="' + G.VERSION + '"><schema/><block once="true"><instruction>' +
        '<chain><rework><user-input>x</user-input></rework></chain>' +
        '</instruction></block></glyph-package>', WITH_BOTH).diag },
    { code: "XmlChainStartsWithItem", run: () => G.fromXML('<glyph-package engine="' + G.VERSION + '"><schema/><block once="true"><instruction>' +
        '<chain><rework chain="item"/><format/></chain>' +
        '</instruction></block></glyph-package>', WITH_BOTH).diag },
    /* the root retired in 2.4.5.01: refused by name rather than read leniently */
    { code: "XmlLegacyRoot",          run: () => G.fromXML('<glyph><block once="true">' +
        '<instruction/></block></glyph>', WITH_BOTH).diag }
  ];

  const notRaised = REFUSALS.filter(r => {
    const g = r.run() || [];
    return !g.some(x => x.code === r.code && x.sev === "fix");
  }).map(r => r.code);
  ok("D-09", "every refusal documented in §11.3 is raised at fix by its trigger",
     notRaised.length ? "documented but not raised: " + notRaised.join(", ") : null);

  /* the reverse gap, the shape D-04 is to D-03 */
  const s11 = md.split(/^### 11\.3 /m)[1];
  const s11codes = s11 ? (s11.split(/^### /m)[0].match(/^\| `([A-Za-z]+)`/gm) || [])
                           .map(r => r.replace(/^\| `|`$/g, "")) : [];
  const undocRefusal = REFUSALS.map(r => r.code).filter(c => s11codes.indexOf(c) === -1);
  const unprobed = s11codes.filter(c => !REFUSALS.some(r => r.code === c));
  ok("D-10", "§11.3 and the probes name the same refusals",
     (undocRefusal.length || unprobed.length)
       ? (undocRefusal.length ? "raised but not in §11.3: " + undocRefusal.join(", ") + ". " : "") +
         (unprobed.length ? "in §11.3 but never probed: " + unprobed.join(", ") : "")
       : null);

  ok("D-08", "every §4 row has a probe in D-07",
     s4rows.length === SECTION4.length ? null
       : "§4 has " + s4rows.length + " rows and D-07 has " + SECTION4.length
         + " probes — a documented operator with no probe cannot be caught when it goes stale");

  /* G17: the worked example in section 4 was stale for a whole release because
     D-07 probes the ROWS and nobody probed the example beneath them. The skill
     carries a hand-written example of the emitted document with the same
     exposure, so it gets a probe rather than a promise. */
  const SKILL = path.resolve(__dirname, "../.claude/skills/glyph-markup/SKILL.md");
  let skillText = null;
  try { skillText = fs.readFileSync(SKILL, "utf8"); } catch (e) {}
  if (skillText === null) ok("D-11", "the published skill exists", ".claude/skills/glyph-markup/SKILL.md not found");
  else {
    const shown = (skillText.match(/<glyph-package engine="[^"]*">[\s\S]*?<\/glyph-package>/) || [])[0];
    /* expansions included deliberately: without it no <invoke> is emitted and
       the probe would compare against a document the engine never ships.
       That is finding G13, one store reached by two paths. */
    const real = G.toXML("[crit-ctx,ex'X']",
      { templates: TPL.templates, rules: RULESTORE,
        expansions: require("../.guidelines/.sources/expansions.json") }).trim();
    ok("D-11", "the worked document in the skill is what the engine emits",
       !shown ? "no worked <glyph-package> example found in SKILL.md"
              : shown === real ? null
              : "the skill shows a document the engine does not emit");
  }

  /* The same exposure in §10: its worked round trip named the block with the
     colon and carried a formula the table no longer held, and no probe read
     it. The source and the document it shows are held to the engine. */
  const s10 = (md.split(/\n## 10\. /)[1] || "").split(/\n## 11\. /)[0];
  const s10src = (s10.match(/```\n([^\n]+)\n```/) || [])[1];
  const s10xml = (s10.match(/```xml\n([\s\S]*?)\n```/) || [])[1];
  const s10real = s10src && G.toXML(s10src, { templates: TPL.templates, rules: RULESTORE,
    expansions: require("../.guidelines/.sources/expansions.json") }).trim();
  ok("D-12", "the §10 round trip shows what the engine emits",
     !s10src || !s10xml ? "no source and xml pair found in §10"
       : s10xml.trim() !== s10real ? "§10 shows a document the engine does not emit for " + JSON.stringify(s10src)
       : /\[[A-Za-z]+:/.test(s10src) ? "§10 writes the colon" : null);

  return D.length;
}
const rD = runReferenceChecks();

/* ------------------------------------------------------------------ *
 * E4 — the round-trip invariant, moved to the AST
 *
 * The old oracle (`trip`, bucket F) asserts XML string equality on a second
 * lap. That was right while the XML was the deliverable and the AST was an
 * inspection panel. T23 reversed it, and the reversal has a cost the old
 * invariant cannot see:
 *
 *     [off]p[on]  ->  <off>p</off>  ->  " p "  ->  <off>p</off>
 *
 * XML equality PASSES. The source lost `[off]` and `[on]` entirely — the mode
 * toggle is gone and only its content survived. An invariant that calls that a
 * fixed point is measuring the serialisation, not the meaning.
 *
 * So the invariant becomes equality of the `full` AST, minus the fields that
 * record HOW the source was spelled rather than WHAT it says:
 *
 *   raw, isAlias   an alias and its canonical are the same command
 *   form           a backtick and a quote hold the same literal
 *
 * Everything semantic is compared, `origin` and `chainElement` included — which
 * is the point of E0 and would be given away by a lazier exclusion set.
 *
 * Known losses are PINNED WITH A REASON rather than excluded, so a new one
 * cannot hide behind a documented one.
 * ------------------------------------------------------------------ */
function runAstInvariant() {
  console.log("\n--- E4 — the round trip, measured on the AST ---");
  const D = [];
  const ok = (id, name, why) => {
    const pin = awaitCheck(id, why);
    if (pin) { console.log(pin.line); if (pin.pass) D.push(id); else failures.push(id); return; }
    if (why) { console.log("  ✗ " + id + ": " + name); console.log("      " + why); failures.push(id); }
    else { console.log("  ✓ " + id + ": " + name); D.push(id); }
  };

  const opts = { templates: TPL.templates, rules: RULESTORE,
                 expansions: require("../.guidelines/.sources/expansions.json") };
  /* Fields that record HOW the source was written, not what it says. An alias
     and its canonical are the same command; a backtick and a quote hold the
     same literal; and `autoClosed` records that the author omitted a closing
     bracket which the engine supplied — the reconstruction writes it out, so
     the flag falls with reason. All four are provenance of the text.

     Everything semantic stays in, `origin` and `chainElement` included. A
     lazier exclusion set would give away exactly what E0 was for. */
  const SPELLING = { raw: 1, isAlias: 1, form: 1, autoClosed: 1, autoClosedCount: 1,
                     /* `at` is a coordinate INTO the source text, so the
                        reconstruction necessarily carries different ones: an
                        alias that normalises or a bracket the engine supplied
                        moves every position after it. It records where, never
                        what — the same class as the rest of this set. */
                     at: 1,
                     /* the descriptor describes the TEXT — its length and its
                        checksum — so a reconstruction necessarily carries a
                        different one. Same class as `at`: it records which
                        source, never what the source says. `stores` stays in,
                        because a reconstruction parsed against a different
                        store would be a real difference. */
                     source: 1 };

  const strip = o => {
    if (Array.isArray(o)) return o.map(strip);
    if (!o || typeof o !== "object") return o;
    const out = {};
    Object.keys(o).forEach(k => { if (!SPELLING[k]) out[k] = strip(o[k]); });
    return out;
  };
  const meaning = src => JSON.stringify(strip(G.toAST(src, opts)));

  /* each entry: why it cannot hold, verified, and never a blanket exclusion */
  const PINNED = {
    "[in-[rwk]]": "`-[` normalises to `[` by design (OPERATOR_TARGET §3.2): marking a bracketed child too would force fromXML to decide whether chain=\"extend\" meant `-rwk` or `-[rwk]`",
    "[off]p[on]": "the mode toggle is lost: <off> reconstructs as prose, so ModeOff becomes Text. NOT a documented non-survivor — found by this check",
    "[logic]let a = 1[/logic]": "fromXmlLogic writes a newline after the opening tag, so every rule's `line` shifts by one. Found by this check",
    "[ph-a,crit]": "the `,` after a hole's name continues the run the name opened, and the name is not a chain member in the XML, so the <chain> it heads reads back as `-`: `origin` goes from `item` to `extend` (EMS-002 ORD-0026, decided 2026-10-25); fromAST is exact"
  };

  const CASES = [].concat(POSITIVE, INCOMPLETE, INVALID, REGRESSION, TEMPLATES, RULE_CASES)
    .filter(c => c && c.id && typeof c.src === "string").map(c => c.src)
    .concat(Object.keys(PINNED));

  /* One cause, not twenty symptoms: `[A],[B]` and `[A][B]` emit IDENTICAL XML,
     because the chain attribute marks bare links only (OPERATOR_TARGET §3.2)
     and a bracketed sibling has nowhere to carry `origin: "item"`. So a comma
     between bracketed commands cannot come back. Pinned by cause rather than
     by listing every source that happens to contain one, which would turn one
     open question into twenty pins nobody could read. */
  const commaBetweenBrackets = src => /,\s*\[/.test(src);

  const broke = [], healed = [], byCause = [];
  let refused = 0, documented = 0;
  CASES.forEach(src => {
    let holds;
    try { holds = meaning(src) === meaning(G.fromXML(G.toXML(src, opts), opts).src); }
    catch (e) { broke.push(JSON.stringify(src).slice(0, 50) + ": threw"); return; }
    if (PINNED[src]) { if (holds) healed.push(src); return; }
    /* the second of the three losses README:58 already pins: content appended
       past a template's declared params has no slot and cannot be recovered */
    if (!holds && /^\[--[a-z-]+/.test(src) && /\[[a-z]/i.test(src.slice(3))) { documented++; return; }
    if (!holds && commaBetweenBrackets(src)) { byCause.push(src); return; }
    /* A refused input has no meaning to preserve: the engine's answer to it IS
       the refusal, and asking whether malformed source survives a round trip
       asks the wrong question of the wrong input. The invariant is a property
       of well-formed sources. Bucket N asserts the refusal itself. */
    if (!holds && (G.parse(src, opts).gaps || []).some(g => g.sev === "fix")) { refused++; return; }
    if (!holds) broke.push(JSON.stringify(src).slice(0, 60));
  });

  ok("RT-01", "meaning survives the round trip everywhere it is not pinned",
     broke.length ? broke.slice(0, 5).join(" | ") + (broke.length > 5 ? " (+" + (broke.length - 5) + ")" : "") : null);
  console.log("      (" + byCause.length + " carry `,[` — pinned by cause; " + refused +
              " are refused at fix, where the round trip is not the question; " + documented +
              " are the template-overflow loss README:58 already pins)");
  ok("RT-02", "no pinned loss has quietly healed",
     healed.length ? "now round-trips — remove the pin and its reason: " + healed.join(" | ") : null);

  /* the reason the invariant moved, asserted rather than argued */
  const off = "[off]p[on]";
  const x1 = G.toXML(off, opts), x2 = G.toXML(G.fromXML(x1, opts).src, opts);
  ok("RT-03", "the AST invariant is strictly stronger than the XML one",
     (x1 === x2 && meaning(off) !== meaning(G.fromXML(x1, opts).src)) ? null
       : "the case that justified moving the invariant no longer demonstrates it");

  /* fromAST over the whole corpus. The oracle is toXML on both sides, so the
     expectations are free — the same shape bucket F uses, pointed at the other
     inverse. This is what proves the AST is complete: a field the projection
     forgot shows up here as a reconstruction that does not re-emit. Two did —
     `expanded` on a template and `slot` on a bound literal, both present in the
     XML and absent from a projection called `full`. */
  const astBroke = [];
  /* the same classification RT-01 uses: a refused source has no meaning to
     preserve, and the template overflow is a loss README:58 already pins.
     Applying one rule in one place and not the other is how a suite starts
     disagreeing with itself. */
  const notAsked = src => PINNED[src]
    || (/^\[--[a-z-]+/.test(src) && /\[[a-z]/i.test(src.slice(3)))
    || (G.parse(src, opts).gaps || []).some(g => g.sev === "fix");
  CASES.filter(src => !notAsked(src)).forEach(src => {
    let a, b;
    try {
      a = G.toXML(src, opts);
      const r = G.fromAST(G.toAST(src, opts), opts);
      b = G.toXML(r.src, opts);
    } catch (e) { astBroke.push(JSON.stringify(src).slice(0, 40) + ": threw"); return; }
    if (a !== b) astBroke.push(JSON.stringify(src).slice(0, 55));
  });
  ok("RT-04", "fromAST reconstructs every corpus source to the same XML",
     astBroke.length ? astBroke.slice(0, 5).join(" | ") +
       (astBroke.length > 5 ? " (+" + (astBroke.length - 5) + ")" : "") : null);

  /* The comma both paths carry.
     This assertion used to read "the AST path keeps a comma the XML path
     cannot", and it was a pin on a real loss: the emitted document had no way
     to say `,` between bracketed siblings, so `[crit[ctx],[ask]]` came back
     from XML as `[crit[ctx][ask]]` — conjunction silently rewritten as
     sequence, which GLOSSARY §0.1 gives a different reading.

     <holds> closed it. The pin is inverted rather than deleted, because the
     loss it described is exactly what must never come back: a suite that drops
     a retired pin loses the memory of what the pin was for. */
  const comma = "[crit[ctx],[ask]]";
  const viaAst = G.fromAST(G.toAST(comma, opts), opts).src;
  const viaXml = G.fromXML(G.toXML(comma, opts), opts).src;
  ok("RT-05", "both paths keep the comma, and conjunction stays conjunction",
     (/,\s*\[/.test(viaAst) && /,\s*\[/.test(viaXml)) ? null
       : "via AST: " + JSON.stringify(viaAst) + " | via XML: " + JSON.stringify(viaXml));

  /* and the difference the loss used to erase is visible in the document */
  ok("RT-07", "conjunction and sequence do not emit the same bytes",
     G.toXML("[simp`X`],[core]", opts) !== G.toXML("[simp`X`][core]", opts) ? null
       : "[A],[B] and [A][B] still emit identical documents");

  /* a thinned envelope is refused rather than half-read */
  const thin = G.fromAST(G.toAST("[in-rwk]", { ...opts, projection: "panel" }), opts);
  ok("RT-06", "a panel envelope is refused, not guessed at",
     (thin.src === "" && (thin.diag || []).some(d => d.code === "ThinnedAST" && d.sev === "fix"))
       ? null : "it tried: " + JSON.stringify(thin.src));

  /* What a call writes into a fill carries the fill's slot, a fill no hole
     names carries its own, and a source definition is source: all of it comes
     back from both inverses. The literal past every parameter carries no slot,
     which is the template-overflow loss README pins (RT-09). A `,` between
     bracketed siblings is the cause RT-01 pins, and only the XML path has it. */
  const overflow = INCLUSION.filter(c => c.id === "TI-05").map(c => c.src);
  const inclusionBroke = [];
  INCLUSION.filter(c => overflow.indexOf(c.src) === -1).forEach(c => {
    const viaAst = G.fromAST(G.toAST(c.src, opts), opts).src;
    if (meaning(c.src) !== meaning(viaAst)) inclusionBroke.push(c.id + " via AST: " + viaAst);
    const viaXml = G.fromXML(G.toXML(c.src, opts), opts).src;
    if (!commaBetweenBrackets(c.src) && meaning(c.src) !== meaning(viaXml)) inclusionBroke.push(c.id + " via XML: " + viaXml);
  });
  ok("RT-08", "what a call writes into a fill, and a source definition, survive both inverses",
     inclusionBroke.length ? inclusionBroke.slice(0, 4).join(" | ") : null);
  const overflowHealed = overflow.filter(src =>
    meaning(src) === meaning(G.fromXML(G.toXML(src, opts), opts).src) ||
    meaning(src) === meaning(G.fromAST(G.toAST(src, opts), opts).src));
  ok("RT-09", "the literal past every parameter is still the pinned overflow loss",
     overflowHealed.length ? "it comes back now — invert this pin and the README line: " + overflowHealed.join(" | ") : null);

  return D.length;
}
const rRT = runAstInvariant();

/* ------------------------------------------------------------------ *
 * the AST schema — the two directions that hold each other
 *
 * `.guidelines/.sources/ast-schema.json` is hand-authored, deliberately: a schema
 * generated from the engine would agree with it by construction and catch
 * nothing. So glyph-check validates envelopes against the declaration, and
 * this bucket asserts the other direction — that what the engine emits
 * conforms. Drift in either one is then a failure, the same way
 * XML_REFERENCE and D-03 hold each other.
 *
 * Acceptance is the mutation criterion from BUNDLE_TARGET §5: break ten
 * things, catch at least nine. A validator nobody has broken is a validator
 * nobody knows the shape of.
 * ------------------------------------------------------------------ */
function runSchemaChecks() {
  console.log("\n--- the AST schema — glyph-check against the engine ---");
  const D = [];
  const ok = (id, name, why) => {
    if (why) { console.log("  ✗ " + id + ": " + name); console.log("      " + why); failures.push(id); }
    else { console.log("  ✓ " + id + ": " + name); D.push(id); }
  };

  const check = CHECK_MOD;

  const opts = { templates: TPL.templates, rules: RULESTORE,
                 expansions: require("../.guidelines/.sources/expansions.json") };
  const CORPUS = [].concat(POSITIVE, INCOMPLETE, INVALID, REGRESSION, LONG,
                           TEMPLATES, CONSTRAINTS, RULE_CASES, ORACLE_COVERAGE, INCLUSION);

  const bad = [], truncated = [], acceptedAnyway = [];
  CORPUS.forEach(c => {
    if (!c || !c.id || typeof c.src !== "string") return;
    let env;
    try { env = G.toAST(c.src, opts); } catch (e) { bad.push(c.id + ": threw"); return; }
    const errs = check.validate(env);
    /* A truncated envelope SHOULD be refused — rule 11, and the deep-nesting
       stress vectors are the only sources that produce one. Asserting that
       every envelope conforms would have made correct behaviour look like a
       failure; asserting nothing would let a real violation hide behind it. */
    if (env.truncatedNodes) {
      truncated.push(c.id);
      if (!errs.length) acceptedAnyway.push(c.id);
      return;
    }
    if (errs.length) bad.push(c.id + ": " + errs[0]);
  });
  ok("SC-01", "every complete corpus envelope conforms to the declared schema",
     bad.length ? bad.slice(0, 4).join(" | ") + (bad.length > 4 ? " (+" + (bad.length - 4) + ")" : "") : null);
  ok("SC-03", "a truncated envelope is refused, not accepted as complete",
     acceptedAnyway.length ? "accepted despite being truncated: " + acceptedAnyway.join(", ")
       : truncated.length ? null : "no corpus source produced a truncated envelope — the check proves nothing");

  /* ten mutations, one per rule the schema states, applied to a real envelope */
  const clone = () => JSON.parse(JSON.stringify(G.toAST("[in-rwk,fmt`x`];/eth/[crit`y`]", opts)));
  const MUTANTS = [
    ["envelope type",        e => { e.type = "NotGlyph"; }],
    ["envelope version",     e => { delete e.version; }],
    ["envelope projection",  e => { e.projection = "panel"; }],
    ["undeclared envelope key", e => { e.smuggled = 1; }],
    ["missing node key",     e => { delete e.segments[0].body[0].origin; }],
    ["undeclared node key",  e => { e.segments[0].body[0].chainOp = "extend"; }],
    ["unknown node type",    e => { e.segments[0].body[0].type = "Whatever"; }],
    ["origin off the list",  e => { e.segments[0].body[0].body[0].origin = "divide"; }],
    ["literal form off the list", e => {
       (function f(l){ (l||[]).forEach(n => { if (n.type === "Literal") n.form = "curly"; if (n.body) f(n.body); }); })
       (e.segments[0].body); }],
    ["schema off the declared one", e => { e.schema = 99; }],
    ["a store fingerprint dropped",  e => { delete e.stores.expansions; }],
    ["source newline off the list",  e => { e.source.newline = "cr"; }],
    ["undeclared key in source",     e => { e.source.mtime = 1; }],
    ["diagnostic at without e", e => {
       e.diagnostics.push({ code:"X", severity:"fix", label:"l", message:"m", at:{ s:0 } }); }]
  ];
  const missed = MUTANTS.filter(m => {
    const e = clone(); m[1](e);
    return check.validate(e).length === 0;
  }).map(m => m[0]);
  ok("SC-02", "the schema catches at least 13 of 14 mutations",
     (MUTANTS.length - missed.length) >= MUTANTS.length - 1 ? null
       : "caught " + (MUTANTS.length - missed.length) + "/" + MUTANTS.length + "; missed: " + missed.join(", "));

  return D.length;
}
const rSC = runSchemaChecks();

/* ------------------------------------------------------------------ *
 * the glyph-package document validator (E3)
 *
 * Written before the emitter it gates, and held to the same standard the AST
 * schema is: acceptance is a mutation test, one per clause of
 * PACKAGE_TARGET.md section 6, at most one escaping. A validator that catches
 * nothing is decorative, and the golden is the only thing it can be pointed at
 * until E3b exists.
 * ------------------------------------------------------------------ */
function runPackageChecks() {
  console.log("\n--- glyph-package — the document validator ---");
  const D = [];
  const ok = (id, name, why) => {
    if (why) { console.log("  \u2717 " + id + ": " + name); console.log("      " + why); failures.push(id); }
    else { console.log("  \u2713 " + id + ": " + name); D.push(id); }
  };
  let GOLD = null;
  try { GOLD = require("../conformance/golden.json"); }
  catch (e) { ok("PK-00", "the golden exists", "conformance/golden.json not found"); return D.length; }

  const refused = GOLD.cases.filter(c => CHECK_MOD.validatePackage(c.package).length);
  ok("PK-01", "every golden document is accepted",
     refused.length ? refused.map(c => c.id + ": " + CHECK_MOD.validatePackage(c.package).join(" | ")).join("  ||  ") : null);

  /* D-02 - the id is a label; the digest is the identity. A pin bound to a
     position silently starts excusing a different vector the moment a case is
     inserted or reordered, and lock T10 only catches a pin whose REASON expired,
     never one that changed subject. */
  const crypto = require("crypto");
  const digestOf = s => crypto.createHash("sha256").update(s, "utf8").digest("hex").slice(0, 12);
  const drifted = GOLD.cases.filter(c => c.digest !== digestOf(c.src)).map(c => c.id);
  ok("PK-04", "every case digest matches its own source",
     drifted.length ? "source edited without the digest following it: " + drifted.join(", ") : null);
  const migrated = GOLD.cases.filter(c => c.pinnedTo && c.pinnedTo !== digestOf(c.src)).map(c => c.id);
  ok("PK-05", "no pin has changed subject",
     migrated.length ? "pinned to a source this case no longer holds: " + migrated.join(", ") : null);

  /* D-04 - `duplicate` and `conflicting` are different words. Same id and same
     content is idempotence and costs nothing; same id and DIFFERENT content is a
     collision, and it is the only one that is a defect. Collapsing them makes a
     re-run indistinguishable from a real clash - and here it hid a vector from
     the snapshot, which is keyed by id. */
  const corpusText = require("fs").readFileSync(require("path").resolve(__dirname, "test-corpus.js"), "utf8");
  const byId = {};
  for (const m of corpusText.matchAll(/\bid:\s*"([A-Z]+-[\w+]+)"\s*,\s*name:\s*"([^"]*)"/g)) {
    (byId[m[1]] = byId[m[1]] || []).push(m[2]);
  }
  const conflicting = Object.keys(byId).filter(id =>
    byId[id].length > 1 && new Set(byId[id]).size > 1);
  ok("PK-06", "no two vectors share an id with different content",
     conflicting.length
       ? "colliding ids, and the snapshot is keyed by id: " + conflicting.join(", ")
       : null);



  const E01 = GOLD.cases.find(c => c.id === "E-01").package;
  const E05 = GOLD.cases.find(c => c.id === "E-05").package;
  const PKM = [
    ["NotAPackage",        E01, d => d.replace("<glyph-package", "<glyph").replace("</glyph-package>", "</glyph>")],
    ["EngineUnstated",     E01, d => d.replace(' engine="' + G.VERSION + '"', "")],
    ["ChainDoubleEncoded", E01, d => d.replace("<go/>", '<go chain="extend"/>')],
    ["ChainUngrouped",     E01, d => d.replace("<note>", '<note chain="item">')],
    ["ChainEmpty",         E01, d => d.replace("<chain>\n          <go/>\n        </chain>", "<chain>\n        </chain>")],
    ["SchemaMissing",      E01, d => d.replace("  <schema/>\n", "")],
    ["InvokeMisplaced",    E01, d => d.replace(
        '<invoke reads="[ELAB[RSN]],[REF[CNST]]" species="composite" depth="1"/>\n        <chain>\n          <go/>\n        </chain>',
        '<chain>\n          <go/>\n        </chain>\n        <invoke reads="[ELAB[RSN]],[REF[CNST]]" species="composite" depth="1"/>')],
    ["InvokeOnAtom",       E01, d => d.replace("<note>", '<note>\n        <invoke reads="[X]" species="composite" depth="1"/>')],
    ["ReadingUnfaithful",  E01, d => d.replace('reads="[ELAB[RSN]],[REF[CNST]]"', 'reads="[ELAB[RSN]]"')],
    ["SegmentUnmarked",    E05, d => d.replace('<block once="true">', "<block>")],
    ["MoodMisplaced",      E05, d => d.replace("<instruction>", '<instruction/>\n    <mood dominant="joy"/>\n    <instruction>')],
    ["TextReflowed",       E01, d => d.replace("<user-input>start</user-input>", "<user-input>\n          start\n        </user-input>")],
  ];
  const inert = PKM.filter(m => m[2](m[1]) === m[1]).map(m => m[0]);
  ok("PK-02", "every mutation actually mutates",
     inert.length ? "these left the document unchanged, so they prove nothing: " + inert.join(", ") : null);

  const missed = PKM.filter(m => {
    const doc = m[2](m[1]);
    return doc === m[1] || !CHECK_MOD.validatePackage(doc).some(e => e.indexOf(m[0]) === 0);
  }).map(m => m[0]);
  ok("PK-03", "one mutation per clause, at most one escapes",
     (PKM.length - missed.length) >= PKM.length - 1 ? null
       : "caught " + (PKM.length - missed.length) + "/" + PKM.length + "; missed: " + missed.join(", "));

  return D.length;
}
const rPK = runPackageChecks();


/* ------------------------------------------------------------------ *
 * the six authored examples — conformance, not illustration
 *
 * These are the input→XML pairs the Regent wrote by hand: the instrument the
 * documentation calls the most reliable one there is, and the thing the handoff
 * had been asking for. They are held apart from the buckets above because they
 * are the only sources here whose *source* was authored as a claim rather than
 * as a test — under T4 the golden derives from these and from the
 * specification, never from an implementation.
 *
 * The XML in conformance/examples.json is what the engine answers. A change to
 * it is therefore a release decision, not a regression to absorb quietly: four
 * of the five moved when `chain` was introduced, and each moved by exactly the
 * lines that carry a bare link.
 * ------------------------------------------------------------------ */
function runExampleChecks() {
  console.log("\n--- the six authored examples ---");
  const D = [];
  const ok = (id, name, why) => {
    const pin = awaitCheck(id, why);
    if (pin) { console.log(pin.line); if (pin.pass) D.push(id); else failures.push(id); return; }
    if (why) { console.log("  ✗ " + id + ": " + name); console.log("      " + why); failures.push(id); }
    else { console.log("  ✓ " + id + ": " + name); D.push(id); }
  };

  let store = null;
  try { store = require("../conformance/examples.json"); }
  catch (e) { ok("E-00", "the examples exist", "conformance/examples.json not found"); return D.length; }

  const opts = { templates: TPL.templates, rules: RULESTORE,
                 expansions: require("../.guidelines/.sources/expansions.json") };

  store.cases.forEach(c => {
    const got = G.toXML(c.src, opts).trim();
    if (got !== c.xml) {
      const a = c.xml.split("\n"), b = got.split("\n");
      let first = "";
      for (let i = 0; i < Math.max(a.length, b.length); i++)
        if (a[i] !== b[i]) { first = "line " + (i + 1) + ": expected " + JSON.stringify(a[i]) +
                                     ", got " + JSON.stringify(b[i]); break; }
      ok(c.id, "authored pair still holds", first || "length differs");
      return;
    }
    /* Round-trip status is PINNED per case rather than demanded of all five.
       E-01 holds an apostrophe, and the README documents that text carrying
       one is substituted rather than preserved — the substitution reaches the
       XML, so that pair is XML-unstable by design. Asserting stability for
       everyone would have made a documented loss look like a defect; asserting
       nothing would let a real regression hide behind it. So each case says
       which it is, and a case that CHANGES its answer fails either way. */
    const back = G.fromXML(got, opts);
    const trips = G.toXML(back.src, opts).trim() === got;
    ok(c.id, "authored pair still holds", trips === !!c.roundTrips ? null
       : c.roundTrips
         ? "was round-trip stable and no longer is: " + JSON.stringify(back.src).slice(0, 80)
         : "is pinned as not round-tripping and now does — remove the pin and its note");
  });

  return D.length;
}
const rE = runExampleChecks();

/* ------------------------------------------------------------------ *
 * projection snapshot — the net under the split
 *
 * The 173 assertions above say the engine still satisfies 173 claims. They do
 * not say the output is unchanged, and for a pure mechanical refactor that is
 * the only honest acceptance criterion: same input, same bytes out. Anything
 * the assertions do not happen to look at can move without a single one going
 * red.
 *
 * So every declared corpus source is run through all three projections and the
 * result checksummed. Taken BEFORE the cut, this is what proves afterwards that
 * nothing else moved.
 *
 * Stores are passed explicitly: the repository's three for every case, with
 * the stores a case brings laid over them. What a refactor must preserve is
 * `same input + same stores -> same bytes`; the maximal set exercises more of
 * the engine than a case's narrower opts do, and a store a case brings of its
 * own — a cyclic template — is projected with it (O5, EMS-002 ORD-0011).
 *
 *   node scripts/test-corpus.js --update-snapshot
 *
 * regenerates it. That flag is also the way to paper over a regression, so it
 * says out loud what it changed and it is never run to make a red suite green.
 * ------------------------------------------------------------------ */
function runSnapshotChecks() {
  console.log("\n--- projection snapshot — same input, same bytes ---");
  const D = [];
  const ok = (id, name, why) => {
    if (why) { console.log("  ✗ " + id + ": " + name); console.log("      " + why); failures.push(id); }
    else { console.log("  ✓ " + id + ": " + name); D.push(id); }
  };

  const fs = require("fs");
  const path = require("path");
  const crypto = require("crypto");
  const SNAP = path.resolve(__dirname, "../.guidelines/.sources/corpus-snapshot.json");
  const SNAP_OPTS = { templates: TPL.templates, rules: RULESTORE,
                      expansions: require("../.guidelines/.sources/expansions.json") };

  /* a case is projected with its own stores laid over these (O5, EMS-002
     ORD-0011): the stores it names replace the repository's, the rest stay */
  const caseOpts = c => c.opts ? { ...SNAP_OPTS, ...c.opts } : SNAP_OPTS;
  const ownStores = c => Object.keys(c.opts || {}).filter(k => c.opts[k] !== SNAP_OPTS[k])
    .reduce((o, k) => (o[k] = c.opts[k], o), {});

  const sum = s => crypto.createHash("sha256").update(s, "utf8").digest("hex").slice(0, 16);

  /* the eight declared arrays; the inline sources of the X/H/F/D checks are
     covered by their own buckets and have no stable id to key on here */
  const CORPUS = [].concat(POSITIVE, INCOMPLETE, INVALID, REGRESSION, LONG,
                           TEMPLATES, CONSTRAINTS, RULE_CASES, ORACLE_COVERAGE);

  const now = {};
  const threw = [];
  CORPUS.forEach(c => {
    if (!c || !c.id || typeof c.src !== "string") return;
    const one = {};
    /* the AST envelope stamps the engine version, so hashing it whole made
       every version bump invalidate all 101 entries at once and bury real
       drift in the noise. The snapshot measures SHAPE; the stamp is recorded
       once in the file's own `engine` field, where it belongs. */
    const O = caseOpts(c);
    const astShape = s => {
      const a = G.toAST(s, O);
      delete a.version;
      return JSON.stringify(a);
    };
    [["xml", s => G.toXML(s, O)],
     ["ast", astShape],
     ["hgml", s => G.toHGML(s, O)]].forEach(pair => {
      try { one[pair[0]] = sum(pair[1](c.src)); }
      catch (e) { one[pair[0]] = "THREW"; threw.push(c.id + "." + pair[0] + ": " + e.message); }
    });
    now[c.id] = one;
  });

  /* Pinned, with the reason, the way H-09 pins its known losses. The snapshot
     found this on its first run and it is a real gap rather than a quirk:
     L-01 and L-02 exist because the XML emitter and the AST were each hardened
     against deep nesting and each got a vector saying so — 8000 levels for the
     XML, a truncation marker at LIMITS.astDepth for the AST. The atomic burn
     was never given either, and nothing crossed the LONG sources with the
     .hgml projection, so nobody found out. Measured: toHGML survives 1600
     levels and overflows between 1600 and 3200.

     Pinned rather than hidden: a NEW throw fails this check, and closing this
     one means deleting its entry, not regenerating the snapshot. */
  /* Emptied by K18. It held `L-01.hgml: Maximum call stack size exceeded` from
     the day this bucket was written: the burn was the one projection with
     neither a ceiling nor a vector, while the XML emitter is hardened to 8000
     levels and the AST truncates with a marker. The burn now stops at the same
     ceiling the AST uses and says so in its own output, so the three
     projections finally agree on what deep means — and SN-01 required the pin
     to be removed rather than letting it outlive its reason. */
  const KNOWN_THROWS = [];
  const unexpected = threw.filter(t => KNOWN_THROWS.indexOf(t) === -1);
  const fixed = KNOWN_THROWS.filter(k => threw.indexOf(k) === -1);
  ok("SN-01", "the only projections that throw are the pinned ones",
     unexpected.length ? "new: " + unexpected.slice(0, 4).join(" | ")
       : fixed.length ? "pinned but no longer throwing — remove from KNOWN_THROWS: " + fixed.join(", ")
       : null);

  const ids = Object.keys(now);

  /* The oracle a port is held to (M01, INTAKE-RUST-LADDER.md §4 R3): the same
     sources the snapshot hashes, written out whole and language-neutral, one
     file per case. Implementation-derived, so NOT conformance — conformance/
     derives from the specification (lock T5); this is only what the JS engine
     answers at this commit, and the port must answer the same bytes. Written
     on demand and never committed: any commit regenerates its own. */
  const exAt = process.argv.indexOf("--export-oracle");
  if (exAt !== -1) {
    const arg = process.argv[exAt + 1];
    const dir = arg && arg.slice(0, 2) !== "--" ? path.resolve(arg)
      : path.resolve(__dirname, "../rust/target/oracle");
    fs.mkdirSync(dir, { recursive: true });
    const guard = f => { try { return f(); } catch (e) { return { threw: e.message }; } };
    const texts = [];
    CORPUS.forEach(c => {
      if (!c || !c.id || typeof c.src !== "string") return;
      const O = caseOpts(c), own = ownStores(c);
      const ast = guard(() => { const a = G.toAST(c.src, O); delete a.version; return a; });
      const text = JSON.stringify({
        id: c.id, engine: G.VERSION, src: c.src, digest: now[c.id],
        ...(Object.keys(own).length ? { stores: own } : {}),
        tokens: guard(() => G.tokenize(c.src, O)),
        diagnostics: guard(() => (G.parse(c.src, O).gaps || [])
          .map(g => ({ sev: g.sev, code: g.code, plain: g.plain }))),
        xml: guard(() => G.toXML(c.src, O)),
        ast: ast,
        hgml: guard(() => G.toHGML(c.src, O))
      }, null, 1) + "\n";
      fs.writeFileSync(path.join(dir, c.id + ".json"), text);
      texts.push(text);
    });
    console.log("  ! oracle written: " + texts.length + " cases to " + dir);

    /* What a port compares outside the case files (EMS-001, from ORD-0002):
       the answers of one JS module over what the case files hold, read back
       from their text. Beside them and never inside, so the case files stay
       the bytes ORD-0001 froze at conformance-v0. */
    const mods = dir + "-modules";
    fs.mkdirSync(mods, { recursive: true });
    const held = texts.map(t => JSON.parse(t));
    const strings = new Set();
    const gather = v => {
      if (typeof v === "string") strings.add(v);
      else if (Array.isArray(v)) v.forEach(gather);
      else if (v && typeof v === "object") Object.keys(v).forEach(k => { strings.add(k); gather(v[k]); });
    };
    held.forEach(gather);
    const S = [...strings].sort();
    /* `lev` is quadratic: each string whole against the first 16 units of the
       next one in sorted order, both ways, so every string is measured and the
       longest costs millions of steps rather than hundreds of billions */
    const lev = S.map((s, i) => {
      const t = S[(i + 1) % S.length].slice(0, 16);
      return [i, t, G.lev(s, t), G.lev(t, s)];
    });
    /* `walk` follows `children`, and the envelope names them `body`: each
       segment's tree is walked as the shape it has, and answers the paths */
    const walks = [];
    held.forEach(h => ((h.ast && h.ast.segments) || []).forEach((sg, k) => {
      const shape = (nd, at) => ({ at: at,
        children: ((nd && nd.body) || []).map((ch, i) => shape(ch, at + "/" + i)) });
      const seen = [];
      G.walk((sg.body || []).map((nd, i) => shape(nd, String(i))), nd => seen.push(nd.at));
      walks.push([h.id + "#" + k, seen]);
    }));
    fs.writeFileSync(path.join(mods, "util.json"), JSON.stringify({
      engine: G.VERSION, strings: S, esc: S.map(G.esc), lev: lev, walk: walks
    }, null, 1) + "\n");

    /* vocabulary.js (from ORD-0003): every table it exports, as the text
       JSON.stringify gives and the digest the envelope's `ck` gives, so a
       table added to the JS reaches the oracle, and the port, on its own;
       and elName over every name of the tables it is read through, then over
       every string of up to 64 units the case files hold, as a gloss and as
       a blend, since no gloss of the tables ends in punctuation */
    const tables = {};
    Object.keys(VOCAB).sort().forEach(k => {
      if (typeof VOCAB[k] === "function") return;
      const text = JSON.stringify(VOCAB[k]);
      tables[k] = { json: text, digest: ck(text) };
    });
    const named = [];
    [["mode", VOCAB.MODE], ["struct", VOCAB.STRUCT], ["meta", VOCAB.META],
     ["instr", VOCAB.INSTR], ["session", VOCAB.SESSION]].forEach(([tier, table]) =>
      Object.keys(table).forEach(k => {
        named.push([k, tier, table[k], VOCAB.elName(k, tier, table[k])]);
        named.push([k, tier, null, VOCAB.elName(k, tier)]);
      }));
    S.filter(x => x.length <= 64).forEach(x => {
      named.push([x, "instr", x, VOCAB.elName(x, "instr", x)]);
      named.push([x, "blend", null, VOCAB.elName(x, "blend")]);
    });
    fs.writeFileSync(path.join(mods, "vocabulary.json"), JSON.stringify({
      engine: G.VERSION, tables: tables, elName: named
    }, null, 1) + "\n");

    /* stores.js (from ORD-0003): the three stores as the repository loads
       them, their digests, and what is read off them — for every name the
       composition table and the vocabulary know, and three it does not —
       with the stores loaded and with none. The digests are of the stores as
       read from disk, which is what the envelope's `stores.rules` hashes: the
       compiled rules live beside the store (rules.js), never on it */
    const EXP = SNAP_OPTS.expansions;
    const fresh = f => JSON.parse(fs.readFileSync(path.resolve(__dirname, "../.guidelines/.sources/" + f), "utf8"));
    const names = [...new Set([...Object.keys(EXP.commands),
      ...["MODE", "STRUCT", "META", "INSTR", "ALIAS", "SESSION"].flatMap(t => Object.keys(VOCAB[t])),
      "crit", "", "XYZ"])];
    const readOff = opts => names.map(n => [n, G.speciesOf(n, opts), G.depthOf(n, opts),
      G.formulaOf(n, opts), G.defOf(n, opts), G.atomsOf(n, opts), G.standsAlone(n, opts)]);
    const digestOf = v => ck(JSON.stringify(v));
    fs.writeFileSync(path.join(mods, "stores.json"), JSON.stringify({
      engine: G.VERSION,
      digests: { templates: digestOf(fresh("templates.json").templates), rules: digestOf(fresh("rules.json")),
                 expansions: digestOf(fresh("expansions.json")), commands: digestOf(fresh("expansions.json").commands) },
      context: {
        templatesFromWhole: digestOf(STORES.createContext({ templates: TPL }).templates),
        templatesFromMap: digestOf(STORES.createContext({ templates: TPL.templates }).templates),
        expansionsFromCommands: digestOf(STORES.createContext({ expansions: EXP.commands }).expansions),
        empty: [STORES.createContext({}).templates, STORES.createContext({}).rules,
                STORES.createContext({}).expansions]
      },
      loaded: readOff(G.createContext(SNAP_OPTS)),
      bare: readOff(G.createContext({})),
      /* read-expansions.js' depsOf, the compiler's reading of a formula, over
         every string of up to 256 units the case files hold: no formula of the
         table carries a return token since H-09 closed, and these do */
      depsOf: S.filter(x => x.length <= 256).map(x => [x, depsOf(x)])
    }, null, 1) + "\n");

    /* lexer.js (from ORD-0004): the 114 sources exercise less than the lexer
       reads — no text span past ASCII, no `[--name =`, no `[logic name]`, no
       mood run, no character outside the BMP — so `tokenize` answers here
       over every string of up to 4096 units the case files hold, and over
       probes written one per branch of lexer.js; `classify` (with the stores,
       with and without session words) and `suggest` over every name those
       tokens carry, the vocabulary's, and a few strangers */
    const PROBES = [
      "ß[off]x[on]y", "[off]ßx[on]y", "[off] never closed", "[OFF]x[ On ]y", "😀[off]x[on]z",
      "[nt/constructor/ x]", "[nt/eth/cnf/clm/ x]", "/eth/cur/ser/joy/awe/hop/lov/ x", "/" + "eth/".repeat(70) + " x",
      "[nt/eth x]", "[nt /xyz/ x]", "/eth", "a/b", "[in-rwk/ctx]", "[in-rwk/ins/fmt]", "[a,/eth/ x]",
      "[--name = x]", "[-- name=]", "[--a.b-c x]", "[--]", "[-- ]", "[--x", "[=", "[= x]",
      "[logic name]x[/logic]", "[logic: a b ]x[ / LOGIC ]", "[logic-n]1+1", "[logicx]", "[LOGIC]",
      "[logic\n name\n]x[/logic]", "[logic", "[logic ]", "[logic:]", "[logic x: y]", "[logic\t-\tz ]q",
      "[raw]a[b]c[/raw]", "[ RAW ]x", "[raw]unclosed", "[raw][/ raw ]", "[on]", "[ on ]x", "[offx]",
      "[/nt]", "[/", "[/nt", "[", "]", "[]", "[ctx", "[a.b_c9]",
      "`a'b`", "`a]b", "`unclosed", "`a;b`", "'a`b'", "'a]b", "'a\nb'", "'unclosed", "'a;b'",
      "\\eth\\ x", "a \\ b", "\\", "x\\y", "[nt\\cnf\\ x]",
      "a;b;;c", ";;;", "[in-rwk,fmt ,  sum]", "[a, b]", "[a,b-c, d]", "[in- rwk]", "[a -b]", "[a-b-c]",
      "r- x", " R: x", "r: x", "r-x", "R-", "[in r- ]", "  r  - x", "R :x", "a:b=c",
      " [nt x]　", "\t[ctx]\r\n", "﻿[ctx]", "[nt'😀']x😀", "[nt`😀`] 😀;",
      "ação [ctx'fichação'] ç", "[nt'a b'] x y",
      "[ctx'x'-crit]", "[ctx -crit]", "[ctx]-crit", "[ctx/ctx]-crit", "a -crit", "[ctx] - crit", "[ctx]-constructor", "[ctx'x' -Crit]",
      "x'-crit", "[ctx]-crit]", "[raw]x[/raw]-crit", "[on]-crit", "/eth/-crit",
      "-crit", "--crit", "[ctx]--crit", "[ctx --crit]", "[in--rwk]", "a--crit", "a ---crit", "--zzz",
      "[ctx foo -crit]", "a\n-crit", "[ctx];-crit", "[ctx'x';-crit]", "[ctx],-crit", "[ctx'x',-crit]",
      "[in-rwk,-fmt]", "a, -crit", "[ctx'x'/eth/-crit]", "[ctx'x' - crit]", "[ctx - crit]", "[in-rwk - fmt]",
      "[ctx] -\tcrit", "[ctx]\n- crit", "x - crit", "- crit", "[ctx] -- crit", "[ctx] -\ncrit", "[ctx]; - crit",
      "[logic]a = 1[/logic]-crit", "[=-crit", "[ctx;;-crit", "[ctx:'x'-crit]", "[ctx: foo -crit]", "[ctx:-crit]",
      "[dfn x=-crit]", "r -crit", "r --crit", "[--t= -crit]", "\\eth\\-crit", "(-crit)", "x/-crit", "[ctx]-crit.",
      "[ctx] -crit,rev", "-crit'x'", "[ph:foo -crit]", "-ins'x',ctx",
      "[logic'calc']x[/logic]", "[logic`calc`]x[/logic]", "[logic 'calc' ]x[/logic]", "[logic'x']", "[logic'x'y]z[/logic]",
      "[logic'a]b'][/logic]", "[logic:'x']a[/logic]", "[logic`it's`]a[/logic]", "[logic'']a[/logic]", "[ctx: a: b]"
    ];
    const lexSources = [...new Set([...PROBES, ...S.filter(x => x.length <= 4096)])];
    const lexed = lexSources.map(x => [x, G.tokenize(x)]);
    const lexNames = [...new Set([
      ...lexed.flatMap(([, ts]) => ts.filter(t => /^(open|closeTag|bareTag|tpl)$/.test(t.k)).map(t => t.v)),
      ...["MODE", "STRUCT", "META", "ALIAS", "INSTR", "SESSION", "EMO", "GLOSS_REVERSE", "ELEMENT_INPUT"]
        .flatMap(t => Object.keys(VOCAB[t])),
      ...(SNAP_OPTS.rules.rules || []).filter(r => r.kind === "blend").map(r => r.emit),
      "", "constructor", "__proto__", "Constructor", "rule", "sec", "iter", "itr", "xyz", "notes", "insteadof"])];
    fs.writeFileSync(path.join(mods, "lexer.json"), JSON.stringify({
      engine: G.VERSION, tokenize: lexed,
      classify: lexNames.map(x => [x, G.classify(x, SNAP_OPTS), G.classify(x, { ...SNAP_OPTS, session: false })]),
      suggest: lexNames.map(x => [x, G.suggest(x)])
    }, null, 1) + "\n");

    /* logic.js (from ORD-0005): the oracle holds 8 Logic nodes, so parseLogic
       answers over every [logic] block the lexer finds in the sources above,
       over every string of up to 256 units the case files hold, and over
       probes written one per rule of expandExpr, freeVars and parseLogic;
       expandExpr and freeVars over the same strings and probes */
    const LOGIC_PROBES = [
      "hp = 3d6kh2", "x = 4d6", "2d8kl", "3 D 6 KH 1", "d6", "10d10kh", "x = pb[y/2]", "pc z", "ar [q]",
      "PB  w.v", "Pc[n]", "^[a+b]", "_ q", "~[r]", "^x", "_x", "~ y.z", "a_b", "__x", "a < 5", "b > 3",
      "c <= 4", "roll.dbl", "roll.dblx", "!x -> y", "? a -> b = 2", "? -> b", "!-> b", "a -> b -> c",
      "# comment", "// c", "a = 1\na = 2", "!", "?", "! x", "? y", "1.5 + y_z", "`quoted` 'q' _",
      "not a and b or c", "x = y if z else w", "min(a, max(b, 3))", "1.5x", "x1 2x",
      "constructor = 1\n__proto__ = 2\ny = constructor + __proto__ + z", "Constructor = 1\nq = CONSTRUCTOR",
      "a != b", "!!x", "a !b", "a=b", "a == b", "a =", "=b", "a\r\nb = c", "  \n\t\n", "x = 'a' + `b`",
      "x = a.b.c", "é = 1", "ação = x", "n = 10 < 3", "k = rolls > 2 < 5", "x -> y = 1", "a b = 1",
      "z = 😀 + w", "t = 2d6 + 1d4kl1 + 3d", "a =!b", "x<!y", "!!!", "p>!q -> r"
    ];
    const logicBlocks = lexed.flatMap(([, ts]) => ts.filter(t => t.k === "logic").map(t => [t.v, t.body]));
    const logicStrings = [...new Set([...LOGIC_PROBES, ...S.filter(x => x.length <= 256)])];
    fs.writeFileSync(path.join(mods, "logic.json"), JSON.stringify({
      engine: G.VERSION,
      parseLogic: [...logicBlocks, ...logicStrings.map(x => ["", x])].map(([n, b]) => [n, b, G.parseLogic(n, b)]),
      expandExpr: logicStrings.map(x => [x, G.expandExpr(x)]),
      freeVars: logicStrings.map(x => [x, G.freeVars(x)])
    }, null, 1) + "\n");

    /* templates.js and rules.js (from ORD-0006): they work on the parser's
       tree, and the parser is ORD-0007. So the JS describes the tree: each
       source parsed with no templates and no rules — the tree the parser has
       built when expansion starts — then expandInvocations, checkRules and
       checkTemplateConstraints run on it here, the body parses the expander
       asks for recorded (parse is handed in, as parse.js hands itself in),
       with the tree after expansion and every diagnostic the three raise.
       Over the 114 sources with the repository's stores, and over probes with
       a store of probe templates: a cycle, a mutual cycle, a broken body,
       named, positional and non-literal arguments, a repeat, constraints, and
       the JS defects the port reproduces (params written as strings, the
       names Object.prototype answers for). What throws is recorded where it
       throws, and nothing after it runs: parse would stop there. Each run is
       then held to parse itself — the tree after, and the diagnostics the
       three raise, equal what a whole parse gives — so the reading of the
       parser's pipeline here is checked, not assumed */
    /* flat, as an arena: a tree 8000 levels deep overflows a recursive dump
       and JSON.stringify alike, and a list of nodes with child indices does not */
    /* a function the JS holds where a value should be — `Object`, which the
       prototype answers for `constructor` — is written as what it is, since
       JSON would drop it */
    const valueOf = v => typeof v === "function" ? { function: v.name } : v;
    const FIELDS = ["id", "raw", "tier", "canonical", "gloss", "alias", "autoClosed", "editorial", "origin",
       "chainElement", "slotName", "depth", "literal", "v", "form", "role", "text", "rawFence", "template",
       "isDef", "mode", "isDefinition", "expanded", "boundSlot", "fromSource"];
    /* `full` adds what only the whole parse sets — the species pass, the
       bindings, the suggestion — and the segments' own fields; every key a
       node or a segment holds must be one the dump knows */
    const FULL = ["species", "compositionDepth", "isBinder", "suggestion"];
    const KNOWN = new Set([...FIELDS, ...FULL, "logic", "emotions", "tok", "children", "parent"]);
    const KNOWN_SEG = new Set(["children", "mood", "autoClosed", "breaks", "cause", "continues", "isReturn", "pendingMode"]);
    const moodOf = e => { const o = { name: e.name, gloss: valueOf(e.gloss) }; if (e.order !== undefined) o.order = e.order; return o; };
    const fieldsOf = (nd, full) => {
      const o = {};
      (full ? [...FIELDS, ...FULL] : FIELDS).forEach(k => {
        if (nd[k] === undefined) return;
        if (k === "suggestion") o[k] = nd[k] && { name: nd[k].name, how: nd[k].how };
        else o[k] = valueOf(nd[k]);
      });
      if (nd.logic) o.logic = nd.logic.name || "";
      if (nd.emotions && nd.emotions.length) o.emotions = nd.emotions.map(moodOf);
      if (nd.tok) o.tok = { k: nd.tok.k, s: nd.tok.s, e: nd.tok.e };
      if (full) Object.keys(nd).forEach(k => { if (!KNOWN.has(k)) throw new Error("parse.json: a node holds " + k); });
      return o;
    };
    const dumpSegs = (segs, full) => {
      const order = [], at = new Map();
      segs.forEach(sg => {
        const stack = sg.children.slice().reverse();
        while (stack.length) {
          const nd = stack.pop();
          if (at.has(nd)) continue;
          at.set(nd, order.length);
          order.push(nd);
          const kids = nd.children || [];
          for (let i = kids.length - 1; i >= 0; i--) stack.push(kids[i]);
        }
      });
      return {
        nodes: order.map(nd => Object.assign(fieldsOf(nd, full), { children: (nd.children || []).map(c => at.get(c)),
          parent: nd.parent == null ? null : at.has(nd.parent) ? at.get(nd.parent) : -1 })),
        segments: segs.map(sg => {
          const kids = sg.children.map(c => at.get(c));
          if (!full) return kids;
          Object.keys(sg).forEach(k => { if (!KNOWN_SEG.has(k)) throw new Error("parse.json: a segment holds " + k); });
          const o = { children: kids, mood: sg.mood.map(moodOf), autoClosed: sg.autoClosed, breaks: sg.breaks, cause: sg.cause };
          if (sg.continues !== undefined) o.continues = sg.continues;
          if (sg.isReturn !== undefined) o.isReturn = sg.isReturn;
          if (sg.pendingMode !== undefined) o.pendingMode = sg.pendingMode === null ? null : at.get(sg.pendingMode);
          return o;
        })
      };
    };
    const PROBE_TEMPLATES = {
      selfref: { gloss: "Calls itself.", params: [], body: "[nt'before'][--selfref][nt'after']" },
      ping: { gloss: "Calls pong.", params: [], body: "[--pong]" },
      pong: { gloss: "Calls ping.", params: [], body: "[ctx[--ping]]" },
      broken: { gloss: "A body that does not parse clean.", params: [], body: "[xyz'a'][nt'b']]" },
      pair: { gloss: "Two holes.", params: [{ name: "first", ask: "the first" }, { name: "second", ask: "the second" }],
              body: "[crit[ph-first`the first`]][rev[ph-second`the second`]]" },
      many: { gloss: "A repeat.", params: [{ name: "item", ask: "an item", repeat: true }, { name: "why", ask: "the reason" }],
              body: "[cat[ph-item`an item`]][rtnl[ph-why`the reason`]]" },
      fenced: { gloss: "Constrained.", params: [{ name: "x", ask: "x" }],
                body: "[itr[ph-x`x`][elab]]", constraints: [{ id: "no-sum", forbid: ["SUM", "@thinking"], why: "stays open", suggest: "keep going" }] },
      Upper: { gloss: "Mixed case name.", params: [], body: "[nt'upper']" },
      strs: { gloss: "Params as strings.", params: ["alpha", "beta"], body: "[crit[ph-alpha`a`]][rev[ph-beta`b`]]" },
      ctor: { gloss: "A hole named constructor.", params: [{ name: "constructor" }, { name: "b" }],
              body: "[crit[ph-constructor`q`]][rev[ph-b`r`]]" },
      rep: { gloss: "A repeat named constructor.", params: [{ name: "constructor", repeat: true }], body: "[cat[ph-constructor`q`]]" },
      Constructor: { gloss: "Found by its own name only.", params: [], body: "[nt'ctor']" },
      bare: { gloss: "Constrained with no rules store.", params: [], body: "[itr[elab]]", constraints: [{ id: "no-sum", forbid: "sum" }] },
      wraprep: { gloss: "A body whose own expansion throws.", params: [], body: "[ctx'w'][--rep]" },
      clash: { gloss: "A body that breaks a rule.", params: [], body: "[mand'x'][opt'x']" },
      /* holes that hold more than their name and question (ORD-0026) */
      held: { gloss: "A hole that holds an example.", params: [{ name: "target" }],
              body: "[crit[ph-target`what to fix`[ex'the login handler']]]" },
      heldlink: { gloss: "A hole with a link after its name.", params: [{ name: "target" }],
                  body: "[crit[ph-target-rev`what`]]" }
    };
    const probeTemplates = { ...TPL.templates, ...PROBE_TEMPLATES };
    const TEMPLATE_PROBES = [
      "[--selfref]", "[--ping]", "[--broken]", "[--pair'a''b']", "[--pair[ph-second'b']'a']",
      "[--pair[ctx]'b']", "[--pair'a'[ctx]]", "[--pair'a'[ctx]'b']", "[--pair]", "[--pair'a''b''c']",
      "[--many[ph-item'x'][ph-item'y']'because']", "[--many'because']", "[--many[ph-item''][ph-item'z']]",
      "[--fenced'q'[sum'x']]", "[--fenced'q'[ovr[sum'x']]]", "[ovr[--fenced'q'[sum'x']]]", "[--fenced'q'[hyp'h']]",
      "[--upper]", "[--UPPER]", "[--Upper]", "[--nosuch'x']", "[--pair='x']", "[--pair'a''b'][--pair'c''d']",
      "[mand[opt'x']][mand[opt'y']]", "[alw[nev'x']]", "[ovr[alw[nev'x']]]", "[elab'a'][hyp'b']", "[brst'x']",
      "[ctx'c'][brst'x']", "[pos[ngt]]", "[pos'a'][ngt'b']", "[--pair[ph-first[ctx]]'b']",
      "[--strs'a''b']", "[--strs[ph-beta'B']'a']", "[--ctor'a''b']", "[--ctor[ph-constructor'C']'a']", "[--rep]",
      "[--rep[ph-constructor'x']]", "[--Constructor]", "[--constructor]", "[constructor]", "[mand'x'][opt'x'];[ctx[__proto__]]",
      "[pos[constructor]]", "[opt[opt[mand'x']]]", "[--wraprep]", "[--clash]",
      "[--held]", "[--held'the parser']", "[--held[ph-target'the parser']]", "[--heldlink]", "[--heldlink'x']"
    ];
    /* without a rules store: checkRules stays out, and the constraints read their
       own names — `[constructor` is one of them, through Object.prototype */
    const BARE_PROBES = ["[--bare[constructor]]", "[--bare[sum'x']]", "[--bare[constructor[sum'x']]]", "[--fenced'q'[constructor]]"];
    const treeRuns = [];
    const MODULE_CODE = /^(TemplateCycle|TemplateParamNotLiteral|TemplateUnknownParam|TemplateDefinedTwice|TemplateConstraint:|Rule:)/;
    const RANK = { fix: 0, ask: 1, note: 2 };
    const catcher = caught => (sev, lab, msg, code, enLab, enMsg) => caught.push({ sev: sev, lab: lab, msg: msg,
      code: code || "Note", enLab: enLab || null, enMsg: enMsg || null });
    /* one level of expansion into `out`: the tree before, each body parse the
       expander asks for — a level of its own, down to where the chain stops —
       what it raises, what it throws, and the tree after. `opts` is what the
       expander reads its registry and `_expanding` from: the context at the
       top, what the expander hands parse below it */
    const expandLevel = (base, opts, out) => {
      out.before = dumpSegs(base.segments);
      out.parses = [];
      const caught = [];
      const rec = (body, o) => {
        const sub = { body: body, expanding: o._expanding };
        out.parses.push(sub);
        expandLevel(G.parse(body, { ...o, templates: {} }), o, sub);
        let whole;
        try { whole = G.parse(body, o); } catch (e) {
          if (!sub.thrown || sub.thrown.message !== e.message) throw new Error("trees.json: the parse of " + body + " is not what parse does");
          throw e;
        }
        if (sub.thrown || JSON.stringify(dumpSegs(whole.segments)) !== JSON.stringify(sub.after))
          throw new Error("trees.json: the parse of " + body + " is not what parse does");
        sub.gaps = whole.gaps.map(g => ({ sev: g.sev, lab: g.lab, msg: g.msg, code: g.code }));
        return whole;
      };
      try { expandInvocations(base.segments, opts, catcher(caught), rec); }
      catch (e) { out.thrown = { stage: "expand", message: e.message }; }
      out.expand = caught;
      out.after = dumpSegs(base.segments);
    };
    const runTrees = (id, src, templates, rules) => {
      const ctx = G.createContext({ templates: templates, rules: rules, expansions: SNAP_OPTS.expansions });
      const run = { id: id, src: src, probe: templates === probeTemplates, withRules: !!rules };
      /* a case's own templates travel whole (O5, EMS-002 ORD-0011) */
      if (templates !== TPL.templates && templates !== probeTemplates) run.templates = templates;
      const base = G.parse(src, { ...SNAP_OPTS, templates: {}, rules: null });
      expandLevel(base, ctx, run);
      const caught = [], Gc = catcher(caught);
      if (!run.thrown) for (const [stage, fn] of [["rules", () => checkRules(base.segments, ctx, Gc)],
                                                  ["constraints", () => checkTemplateConstraints(base.segments, ctx, Gc)]]) {
        try { fn(); } catch (e) { run.thrown = { stage: stage, message: e.message }; }
        run[stage] = caught.splice(0);
        if (run.thrown) break;
      }
      /* held to parse itself */
      let whole, threw = null;
      try { whole = G.parse(src, { ...SNAP_OPTS, templates: templates, rules: rules }); } catch (e) { threw = e.message; }
      const mine = [].concat(run.expand || [], run.rules || [], run.constraints || [])
        .map((g, k) => [g, k]).sort((a, b) => RANK[a[0].sev] - RANK[b[0].sev] || a[1] - b[1])
        .map(([g]) => JSON.stringify([g.sev, g.lab, g.msg, g.code]));
      const theirs = whole ? whole.gaps.filter(g => MODULE_CODE.test(g.code) || g.msg.indexOf("no corpo de <code>[--") === 0)
        .map(g => JSON.stringify([g.sev, g.lab, g.msg, g.code])) : null;
      if (threw !== (run.thrown ? run.thrown.message : null) ||
          (whole && (JSON.stringify(dumpSegs(whole.segments)) !== JSON.stringify(run.after) ||
                     JSON.stringify(theirs) !== JSON.stringify(mine))))
        throw new Error("trees.json: the run of " + id + " is not what parse does");
      treeRuns.push(run);
    };
    CORPUS.forEach(c => { if (c && c.id && typeof c.src === "string") runTrees(c.id, c.src, caseOpts(c).templates, caseOpts(c).rules); });
    TEMPLATE_PROBES.forEach((src, k) => runTrees("probe-" + (k + 1), src, probeTemplates, RULESTORE));
    BARE_PROBES.forEach((src, k) => runTrees("bare-" + (k + 1), src, probeTemplates, null));
    /* compileRules, over the repository's store and a probe store: a key met
       twice, a class in `then` holding `first`, overlapping classes, a class
       the store lacks, and the three ways a blend is refused */
    const PROBE_RULES = {
      classes: { k: ["A", "B", "A"], j: ["B", "C"] },
      rules: [
        { id: "p1", kind: "pair", a: "B", b: "A" }, { id: "p2", kind: "pair", a: "A", b: "B" },
        { id: "p3", kind: "pair", a: "C", b: "C" }, { id: "o1", kind: "order", first: "A", then: "@k" },
        { id: "o2", kind: "order", first: "Q", then: "@missing" }, { id: "o3", kind: "order", first: "Q", then: "R" },
        { id: "c1", kind: "precondition", target: "C", requiresBefore: ["@k", "@j", "Z"] },
        { id: "c2", kind: "precondition", target: "D" },
        { id: "b1", kind: "blend", when: ["@k", "C"], emit: "e", means: "m" },
        { id: "b2", kind: "blend", when: ["A", "B"], emit: "e" }, { id: "b3", kind: "blend", when: ["A"], emit: "e", means: "m" },
        { id: "b4", kind: "blend", when: ["A", "B"], means: "m" }, { id: "x1", kind: "other" }
      ]
    };
    const compiled = store => {
      const c = compileRules(store);
      return { pairs: Object.keys(c.pairs).map(k => [k, c.pairs[k].id]),
               order: c.order.map(o => [o.rule.id, o.first, o.then]),
               pre: c.pre.map(q => [q.rule.id, q.target, Object.keys(q.accept)]),
               blends: c.blends.map(b => [b.rule.id, b.when, b.emit, b.means]) };
    };
    fs.writeFileSync(path.join(mods, "trees.json"), JSON.stringify({
      engine: G.VERSION, probeTemplates: PROBE_TEMPLATES, probeRules: PROBE_RULES,
      compileRules: { repository: compiled(RULESTORE), probe: compiled(PROBE_RULES) }, runs: treeRuns
    }, null, 1) + "\n");

    /* parser.js (from ORD-0007): every source parsed as the snapshot parses it,
       once in pt-BR and once in en-EU — the tree with every field a
       projection reads, the segments, and the diagnostics as parse returns
       them — and probes, one or more per branch of parse(), some of them
       without the session words or without valency */
    const PARSE_PROBES = [
      "", "[", "[ ]", "[ctx", "]", "[/ctx]", "[ctx[sum'x'][/ctx]'y'", "[--t[/undefined]x", "[--t: a]", "[ctx: a, b]",
      "[block: a, b]", "[ctx: a = b - c]", "[ctx: 'q' `r`]", "[ctx:]", "[ctx`x]", "[ctx`x;", "[ctx`x", "[ctx'x",
      "[ctx/eth/'x']", "/eth/xyz/", "[ctx/constructor/]", "/cnf/[sum/eth/]", "[rw-", "[rw-]", "[rw-cr'x']",
      "[in-rwk/ctx]", "\\eth\\", "[ctx'a','b']", "[dfn'a'='b']", "a;b;;c", ";;", "[ctx;;", "[off]x[on]y", "[off]x",
      "[ctx[off]raw text", "[off]a[on][off]b", "[raw]x[/raw]", "[raw]x", "[ctx[raw]y[/raw]", "[logic]a = b[/logic]",
      "[logic q]a -> b[/logic]", "[logic]a", "[ctx[logic]x = 1[/logic]]", "r- x", "R: y", "if x", "rd", "...", "constructor",
      "Constructor", "[ctx] prose ist", "[ph-x`q`]", "[ph-x]", "[ph[ctx]]", "[block]", "[block'n']", "[block[ctx]'n']",
      "[section[logic]x[/logic]]", "[ctx[sum[ctx[sum[ctx[sum[ctx[sum[ctx[sum[ctx",
      "[ctx[sum[ctx[sum[ctx[sum[ctx[sum[ctx[sum;", "[ctx[sum[ctx[sum[ctx;", "[ctx[sum[ctx[sum[ctx[sum[ctx[sum;",
      "[ctx[sum[ctx[sum[ctx[sum[ctx[sum[ctx;", "[gt'a']", "[gt: a]", "[gt'a''b'''c']",
      "[cat'a']", "[cat'a','b']", "[ctx]", "[ctx'x']", "[--x=]", "[--x=[ctx]]", "[--nosuch]", "[--constructor]",
      "[--toString]", "[--Germinate]", "[sum`organized`[ctx]][ref'organized']", "[sum'a'[ctx]][sum'a'[ctx]]",
      "[sum'toString'[ctx]]", "[sum'__proto__'[ctx]]", "[sum'two words'[ctx]]", "[sum[ctx]'late']", "[sum'x'-ctx]",
      "[xyzzy]", "[summ]", "[constructor]", "[__proto__'x']", "[pos[constructor]]", "[rw-cr-ctx]", "[a-b,c]",
      "[ctx[--germinate'x']]", "[mand'x'][opt'x']", "[ctx'x'][ctx'y'];[ctx]", "[CTX'Upper']", "[cx'alias']",
      "[heavyreview]", "[ctx`x`'y'[sum]'z']", "[ctx]]", "[--t'a'", "[ctx[--t]]]", "[skeptic'x']", "[sceptic'x']",
      "[ref'nada']", "[ref'RFC 2119']", "[ref'a'][sum'a'[ctx]]", "[ref'a','b'[ctx]]",
      "[fbk]", "[fbk'plan b']", "[fbk: x]", "[rev-fbk]", "[fbk[ctx]]", "[hyp]",
      "[pt'1.1']", "[if'a > b'[ctx'x']]", "[sum'ready'[ctx]][if'ready']", "[if'']", "[pt:intro'1.1'[ctx]]", "[if`it's \"x\"`]", "[if]",
      "[--germinate a,b]", "[--reinforce rule,`why`]", "[--reinforce `r`,`w` and more]",
      "[--t=/eth/]", "[--zz/eth/]", "[--reinforce'a''b'/eth/]", "[--t=[ctx'x']/eth/]",
      "[on]", "[on]x", "[ctx[on]]", "[ctx'x'][on]", "[on];", "r- [on]", "[off]a[on][on]b", "[off]a[on]b", "[on", "[modeon]",
      "[ctx-[on]]", "[off]", "[ctx'x'][off]", "[ctx[off]", "[off][on]", "[off] ", "off", "on", "[ctx off]", "[ctx,off]",
      "[off;[ctx'a']", "[ctx'a'],[off", "[on'x']", "[off'x']", "[ctx-on]",
      "[ctx'x'-crit]", "[ctx -crit]", "[ctx]-crit", "[in[ctx]-crit]", "[ctx-'x'-crit]", "[ctx]-crit,rev", "[ctx/ctx]-crit",
      "[ctx'x'-crit/eth/]", "[ins`a`]->[ins`b`]", "a -crit", "[ctx] - crit", "[ins'well-known']", "well-known", "[ctx]-constructor",
      "[ctx]-rd", "[ph'q'-crit]", "[sum'x'-ctx]", "[ctx]-zzz",
      "-crit", "--crit", "[ctx]--crit", "[ctx --crit]", "[in--rwk]", "a--crit", "a ---crit", "--zzz",
      "[ctx foo -crit]", "a\n-crit", "[ctx];-crit", "[ctx'x';-crit]", "[ctx],-crit", "[ctx'x',-crit]",
      "[in-rwk,-fmt]", "a, -crit", "[ctx'x'/eth/-crit]", "[ctx'x' - crit]", "[ctx - crit]", "[in-rwk - fmt]",
      "[ctx] -\tcrit", "[ctx]\n- crit", "x - crit", "- crit", "[ctx] -- crit", "[ctx] -\ncrit", "[ctx]; - crit",
      "[logic]a = 1[/logic]-crit", "[=-crit", "[ctx;;-crit", "[ctx:'x'-crit]", "[ctx: foo -crit]", "[ctx:-crit]",
      "[dfn x=-crit]", "r -crit", "r --crit", "[--t= -crit]", "\\eth\\-crit", "(-crit)", "x/-crit", "[ctx]-crit.",
      "[ctx] -crit,rev", "-crit'x'", "[ph:foo -crit]", "-ins'x',ctx",
      "[ph'q'[crit'x']]", "[ph-a[crit'x']]", "[ph-a-crit]", "[ph -crit]", "[ph[crit'x']-rev]", "[ph-a,crit]",
      "[ph-a-zzz]", "[ph'q''r']", "[ph'q' prose]", "[ph'q'[crit'x']][ctx'q']", "[ph-a`q`]", "[ph-a]",
      "[ph[crit'x']'q']", "[ph-a-crit'q']", "[ph-a'q'-crit]", "[ph -crit'q']", "[ph -crit,rev]", "[ph- a[crit]]",
      "[ph-a-crit,rev[sum'x']'q']", "[ph[off]x[on]]", "[ph[logic]a = 1[/logic]]", "[ph[raw]x[/raw]]",
      "r- [ph'q'[crit'x']]", "[ctx[ph-a[crit'x']]]", "[ph'q'[ph-b[crit'x']]]",
      "[crit'a','b','c']", "[ctx: a: b]", "[ph-a: q]", "[rw-cr: x]", "[ctx'x': y]", "[ctx[sum]: y]", "[--germinate: crit]",
      "[ctx: 'a'-crit]", "[ctx: a=b]", "[ctx: a ,, b]", "[ctx: a\nb]", "[val: a]", "[block:review[ctx'x']]", "note: hello",
      "[block'review'[ctx'x']][ref'review']", "[section'intro'[ctx]]", "[sum'review'[ctx'x']][block'review']", "[block'']",
      "[block[ctx'x']'late']", "[tpl:somename'body text']", "[tpl'x']", "[logic'calc']a = 1[/logic]", "[logic`calc`]a = 1[/logic]",
      "[logic:calc]a = 1[/logic]", "[logic:]a = 1[/logic]", "[logic: it's]a = 1[/logic]", "[logic'x']", "[logic 'x']", "[logic'x'] y"
    ].concat(INCLUSION.map(c => c.src), [
      /* the inclusion's edges: a repeat fill that carries, a carried run with
         `,`, a carried prose word, a call before its source definition, a
         definition calling itself, a binding in a definition never called, a
         fill no hole names carrying a constrained command, a hole nested in a
         fill, and a definition whose hole holds more with no question */
      "[--best-of'c','A','B'[ph-more'C'[crit'x']][ph-more'D'][ph-criterion'k']]",
      "[--reinforce[ph-rule[crit'x'],[sum'y']]'b']", "[--reinforce[ph-rule'a' plain words]'b']",
      "[--t][--t=[mand[ph-x`q`]]][--t'v']", "[--t=[--t]][--t]", "[--t=[sum'a'[ctx]]][ref'a']",
      "[--loop'x''p''u'[ph-zzz'v'[instof'w']]]", "[--reinforce[ph-rule'a'[ph-q`nested`]]'b']",
      "[--t=[mand[ph-x[crit'h']]]][--t[ph-x[sum'c']]]",
      /* a fill that carries prose and then a chain link (EMS-002 ORD-0025) */
      "[--reinforce[ph-rule'a' w -crit]'b']", "[--reinforce'a''b'[ph-zzz'v' w -crit,rev]]"
    ]);
    const NO_SESSION = ["constructor", "[constructor]", "rd", "[ctx] prose ist"];
    const NO_VALENCY = ["[gt'a']", "[ctx]", "[cat'a']"];
    const parseRuns = [], xmlRuns = [];
    /* how a run's stores differ from the uniform set, so a port can build
       them again: the probe templates by name, a case's own templates whole
       (ORD-0011), no rules, a composition store of its own, and the flags */
    const marks = (run, opts) => {
      if (opts.templates === probeTemplates) run.probeTemplates = true;
      else if (opts.templates !== SNAP_OPTS.templates) run.templates = opts.templates;
      if (opts.rules !== SNAP_OPTS.rules) run.withRules = false;
      if (opts.expansions !== SNAP_OPTS.expansions) run.expansions = opts.expansions;
      if (opts.session === false) run.session = false;
      if (opts.valency === false) run.valency = false;
    };
    /* emit-xml.js (from ORD-0008): toXML over the same sources and options,
       plain and with `describe` */
    const runXml = (id, src, opts) => {
      const run = { id: id, src: src };
      marks(run, opts);
      for (const [k, o] of [["xml", opts], ["describe", { ...opts, describe: true }]]) {
        try { run[k] = G.toXML(src, o); } catch (e) { run[k] = { thrown: e.message }; }
      }
      xmlRuns.push(run);
    };
    /* emit-ast.js (from ORD-0009): toAST over the same sources and options,
       the envelope whole; for the probes, the panel projection, pt-BR, and a
       source carried with its uri */
    const astRuns = [];
    const runAst = (id, src, opts, probe) => {
      const run = { id: id, src: src };
      marks(run, opts);
      const variants = [["full", opts]];
      if (probe) variants.push(["panel", { ...opts, projection: "panel" }], ["pt", { ...opts, lang: "pt" }],
                               ["embed", { ...opts, uri: "file:///x.pgml", embedSource: true }]);
      for (const [k, o] of variants) {
        try { run[k] = G.toAST(src, o); } catch (e) { run[k] = { thrown: e.message }; }
      }
      astRuns.push(run);
    };
    /* burn.js (from ORD-0009): toHGML over the same sources and options, and
       for the probes with the prose kept */
    const hgmlRuns = [];
    const runHgml = (id, src, opts, probe) => {
      const run = { id: id, src: src };
      marks(run, opts);
      for (const [k, o] of probe ? [["hgml", opts], ["keepText", { ...opts, keepText: true }]] : [["hgml", opts]]) {
        try { run[k] = G.toHGML(src, o); } catch (e) { run[k] = { thrown: e.message }; }
      }
      hgmlRuns.push(run);
    };
    const runParse = (id, src, opts) => {
      runXml(id, src, opts);
      runHgml(id, src, opts, !/^[A-Z]+-\d+$/.test(id));
      runAst(id, src, opts, !/^[A-Z]+-\d+$/.test(id));
      const run = { id: id, src: src };
      marks(run, opts);
      for (const lang of ["pt", "en"]) {
        let r;
        try { r = G.parse(src, lang === "en" ? { ...opts, lang: "en" } : opts); }
        catch (e) { run[lang] = { thrown: e.message }; continue; }
        const tree = dumpSegs(r.segments, true);
        if (lang === "pt") run.tree = tree;
        else if (JSON.stringify(tree) !== JSON.stringify(run.tree)) throw new Error("parse.json: the tree of " + id + " moves with the language");
        run[lang] = r.gaps.map(g => ({ sev: g.sev, lab: g.lab, msg: g.msg, code: g.code, at: g.at || null, plain: g.plain }));
      }
      parseRuns.push(run);
    };
    CORPUS.forEach(c => { if (c && c.id && typeof c.src === "string") runParse(c.id, c.src, caseOpts(c)); });
    /* the part bucket's sources travel with the probes (EMS-002 ORD-0033) */
    PARSE_PROBES.concat(PART.map(c => c.src)).forEach((src, k) => runParse("probe-" + (k + 1), src, SNAP_OPTS));
    NO_SESSION.forEach((src, k) => runParse("nosession-" + (k + 1), src, { ...SNAP_OPTS, session: false }));
    NO_VALENCY.forEach((src, k) => runParse("novalency-" + (k + 1), src, { ...SNAP_OPTS, valency: false }));
    /* the template probes parsed whole: the expander handed the real parse,
       every level down, with the probe templates, and without the rules */
    TEMPLATE_PROBES.forEach((src, k) => runParse("tpl-" + (k + 1), src, { ...SNAP_OPTS, templates: probeTemplates }));
    /* a composition store with an entry of no species and one whose depth is not a number */
    const PROBE_EXPANSIONS = { commands: { CTX: { species: "atom" }, SUM: { species: "composite", depth: "2" }, REF: { depth: 1 } } };
    ["[ctx[sum'x']]", "[ref'x'][nt'y']"].forEach((src, k) => runParse("store-" + (k + 1), src, { ...SNAP_OPTS, expansions: PROBE_EXPANSIONS }));
    BARE_PROBES.forEach((src, k) => runParse("tpl-bare-" + (k + 1), src, { ...SNAP_OPTS, templates: probeTemplates, rules: null }));
    fs.writeFileSync(path.join(mods, "parse.json"), JSON.stringify({ engine: G.VERSION, runs: parseRuns }, null, 1) + "\n");

    /* registry.json (EMS-002 ORD-0008): a template's body is parsed with what
       useRules and useExpansions registered, never with the call's stores, so
       each probe answers twice — with nothing registered, the state every file
       above is written in, and with the repository's stores registered, as the
       CLI and the engine run — and the registry is emptied again after */
    const REGISTRY_EXTRAS = { ...PROBE_TEMPLATES, clash: { body: "[mand'x'][opt'x']" }, nested: { body: "[crit[--clash]]" } };
    const regOpts = { ...SNAP_OPTS, templates: { ...TPL.templates, ...REGISTRY_EXTRAS } };
    const REGISTRY_PROBES = ["[--clash]", "[--clash][--clash]", "[crit[--clash]]", "[ovr[--clash]]", "[--nested]"]
      .concat(TEMPLATE_PROBES, TEMPLATES.map(c => c.src));
    const regAnswer = src => {
      const one = {};
      for (const lang of ["pt", "en"]) {
        try { one[lang] = G.parse(src, lang === "en" ? { ...regOpts, lang: "en" } : regOpts).gaps.map(g => ({ sev: g.sev, code: g.code, plain: g.plain })); }
        catch (e) { one[lang] = { thrown: e.message }; }
      }
      one.xml = guard(() => G.toXML(src, regOpts));
      one.hgml = guard(() => G.toHGML(src, regOpts));
      return one;
    };
    const unregistered = REGISTRY_PROBES.map(regAnswer);
    G.useRules(SNAP_OPTS.rules);
    G.useExpansions(SNAP_OPTS.expansions);
    const registered = REGISTRY_PROBES.map(regAnswer);
    G.useRules(null);
    G.useExpansions(null);
    fs.writeFileSync(path.join(mods, "registry.json"), JSON.stringify({
      engine: G.VERSION, templates: REGISTRY_EXTRAS, sources: REGISTRY_PROBES, none: unregistered, registered: registered
    }, null, 1) + "\n");
    /* and the emitter's own branches: a literal named after a member of the
       prototype, a mood the prototype answers, return blocks, a chain against
       a conjunction, an imperative, bindings and their references, and a
       mood in a return block */
    const XML_PROBES = ["[ctx'toString']", "[ctx'__proto__'][sum'constructor']", "[ctx'x']/constructor/", "/eth/cnf/clm/[ctx]",
      "r- [tgt'x'][zzz]", "R: [ctx[sum]]", "r-", "r- [ph-x`q`]", "[a-b,c]", "[a-b-c]", "[in-rwk,ctx]", "[simp'X'],[core]",
      "[simp'X'][core]", "[simp'X'],[core],[ctx'y']", "[a],[b[c],[d]]", "[bold[ctx]]", "[bold'x']", "[sum`organized`[ctx]][ref'organized']",
      "[sum`organized`[ctx]] organized", "[crit'x']", "[logic q]a -> b\n! c -> d = e\nz = y + 1[/logic]", "[ctx: a, b]",
      "[ph-x`q`][ph-y]", "[--germinate]", "[--germinate[ph-alvo'A']]", "[dfn'a']", "[in-zzz]", "[a],[zzz]", "[ctx`x` 'y']",
      "[ctx[raw] <b> & [/raw]]", "[off]a <b> \"c\"[on]", "[gt'a'[ctx]]", "[ctx-cat'a']", "[ctx;;[sum]", "[ctx]] [sum]",
      "[ctx'a'];[=[sum'b']", ...["[a[x]],[b[y]]", "[a[a]],[b]", "[a[a[x]]],[b]"].map(t => "[ctx".repeat(13) + t),
      "r- [ctx'x']/eth/", "/eth/prd/hop/ R: [ctx[sum]]", "r- /eth/"];
    XML_PROBES.forEach((src, k) => runXml("xml-" + (k + 1), src, SNAP_OPTS));
    fs.writeFileSync(path.join(mods, "xml.json"), JSON.stringify({ engine: G.VERSION, runs: xmlRuns }, null, 1) + "\n");
    /* and the envelope's own: line endings, a tree cut in the panel, the
       prototype's gloss where no rules store stops the parse */
    ["[ctx'a']\r\n[sum'b']", "[ctx'a']\r\n[sum'b']\n[nt'c']", "\n[ctx]\r\n", "[ins".repeat(210)]
      .forEach((src, k) => runAst("ast-" + (k + 1), src, SNAP_OPTS, true));
    ["[__proto__'x']/constructor/", "[constructor[ctx]]"].forEach((src, k) =>
      runAst("ast-bare-" + (k + 1), src, { ...SNAP_OPTS, rules: null }, true));
    fs.writeFileSync(path.join(mods, "ast.json"), JSON.stringify({ engine: G.VERSION, runs: astRuns }, null, 1) + "\n");
    /* and the burn's own: literals it folds, the repository's blend at the top
       and nested, an operand the formula also writes, a burn deeper than the
       cut, and a composition store of probes — a cycle, a chain past the
       limit, a formula with no head, a formula whose head holds a literal —
       and no store at all */
    const BURN_STORE = { commands: {
      AAA: { species: "composite", depth: 1, formula: "[bbb]" }, BBB: { species: "composite", depth: 1, formula: "[aaa]" },
      HEADLESS: { species: "composite", depth: 1, formula: "'just text'" },
      QUOTE: { species: "composite", depth: 1, formula: "[ctx'fixed']" }, CTX: { species: "atom", depth: 0 } } };
    for (let i = 0; i < 26; i++) BURN_STORE.commands["C" + i] = { species: "composite", depth: 1, formula: "[c" + (i + 1) + "]" };
    for (let i = 1; i <= 5; i++) BURN_STORE.commands["F" + i] = { species: "composite", depth: 1, formula: "[f" + (i % 5 + 1) + "]" };
    [["[ctx`it's  a\ttest`]", SNAP_OPTS], ["[rev'x'][dist'y']", SNAP_OPTS], ["[ctx[rev'x'][dist'y']]", SNAP_OPTS],
     ["[rmbr[get[ctx]]'X']", SNAP_OPTS], ["[crit".repeat(203), SNAP_OPTS], ["[aaa'x']", { ...SNAP_OPTS, expansions: BURN_STORE }],
     ["[c0'x']", { ...SNAP_OPTS, expansions: BURN_STORE }], ["[headless[ctx]]", { ...SNAP_OPTS, expansions: BURN_STORE }],
     ["[quote'mine']", { ...SNAP_OPTS, expansions: BURN_STORE }], ["[crit'x']", { ...SNAP_OPTS, expansions: null }], ["[f1'x']", { ...SNAP_OPTS, expansions: BURN_STORE }]
    ].forEach(([src, o], k) => runHgml("burn-" + (k + 1), src, o, true));
    fs.writeFileSync(path.join(mods, "hgml.json"), JSON.stringify({ engine: G.VERSION, runs: hgmlRuns }, null, 1) + "\n");

    /* inverse.js (from ORD-0009): the way back's own probes, made here so the
       recorder takes them with the suite's round trips — an element the
       prototype answers for, a mood it answers for, references past U+FFFF,
       the malformed shapes, and envelopes the way back refuses */
    const PKG = b => '<glyph-package engine="' + G.VERSION + '"><schema/><block once="true">' + b + "</block></glyph-package>";
    [PKG("<constructor/>"), PKG("<toString><user-input>x</user-input></toString>"),
     PKG('<mood dominant="constructor" also="focus,__proto__"/><context/>'),
     PKG("<context><user-input>&#128512; &#x41;&#65; &amp;lt; &#xD83D;&#xDE00; &#x;</user-input></context>"),
     PKG('<instruction><context chain="item"/><example chain="item"/></instruction>'),
     PKG('<holds><context/><example join="item"/></holds><chain><context chain="item"/><example/></chain>'),
     PKG("<context><example>"), PKG("<context></example></context>"), PKG("<context"), "<glyph><block once=\"true\"/></glyph>",
     "nada aqui", PKG('<zzz><user-input>kept</user-input></zzz><needs slot="2">q</needs><needs slot="alvo">q</needs>'),
     PKG('<template name="t" expanded="true"><context><user-input slot="alvo">A</user-input><user-input slot="9">n</user-input></context></template>'),
     PKG('<unresolved tag="Zz" chain="extend"><context/></unresolved><off>a\nb</off><raw>x]y</raw>'),
     PKG('<logic name="q"><rule kind="let"><source>a = 1</source></rule></logic>'),
     '<glyph-package><block once="true" continues="previous"><context/></block><break/><block once="true"><sum/></block></glyph-package>',
     PKG('<context name="a" name="b"><user-input>&apos;q&apos;</user-input></context>< context/><raw>   </raw>'),
     PKG('<instruction chain="extend"/><user-input>x</user-input><context chain="item"/>'),
     PKG('<context><instruction chain="extend"/><user-input>x</user-input><example chain="item"/></context>'),
     PKG('<context chain="item"/>'),
     PKG("<" + Object.keys(VOCAB.SESSION)[0] + "/>"), PKG('<user-expectative expects="context"><context/></user-expectative>'),
     PKG('<block name="review" binds="review"><context/></block><section name=""/><part name="intro" n="1.1"/>'),
     PKG('<template><user-input>x</user-input></template><placeholder name="q"><needs slot="a">w</needs><criticise chain="extend"/></placeholder>'),
     PKG('<logic name="it&apos;s"><rule kind="let"><source>a = 1</source></rule></logic>')
    ].forEach(x => { try { G.fromXML(x); } catch (e) { /* recorded where it throws */ } });
    const ENV = segs => ({ type: "GlyphAST", schema: 2, projection: "full", segments: segs });
    [ENV([{ mood: [{ name: "eth" }, {}], continues: true, isReturn: true, breaks: 1, body: [
        { type: "Literal", value: "a`b", form: "tick" }, { type: "Literal", value: "c", form: "tick" },
        { type: "Raw", value: "prose", form: "raw" }, { type: "Raw", value: "q", form: "quote" }, [],
        { type: "Nope" }, { type: "Truncated", atDepth: 200, omittedNodes: 7 }, 5,
        { type: "Command", raw: "CTX", canonical: "CTX", name: "n[1]", origin: "item", body: [{ type: "Text", value: "t" }] },
        { type: "Command", canonical: "SUM", chainElement: true, origin: "extend" },
        { type: "Command", canonical: "CTX", chainElement: true, origin: "item" },
        { type: "Template", name: "germinate", expanded: true, body: [{ type: "Command", slotName: true, canonical: "X" },
          { type: "Literal", value: "A", form: "quote", slot: "alvo" }, { type: "Literal", value: "B", slot: "2" }] },
        { type: "Template", name: "d", isDefinition: true, body: [{ type: "Verbatim", value: "v]" }] },
        { type: "Logic", name: "q", rules: [{ source: "a = 1" }, {}] }, { type: "ModeOff", body: [{ type: "Text", value: "p" }] }] },
      { body: [] }, { breaks: 0, body: [{ type: "Command", raw: "nt" }] }]),
     { ...ENV([]), projection: "panel" }, { type: "Other" }, [], "text", null
    ].forEach(env => G.fromAST(env));
    console.log("  ! module oracle written: util, vocabulary, stores, lexer, logic, trees, parse, xml, ast, hgml to " + mods);
  }

  if (process.argv.indexOf("--update-snapshot") !== -1) {
    let prev = null;
    try { prev = JSON.parse(fs.readFileSync(SNAP, "utf8")).cases; } catch (e) { /* first run */ }
    const moved = prev ? ids.filter(id => !prev[id] ||
      ["xml", "ast", "hgml"].some(k => prev[id][k] !== now[id][k])) : [];
    /* D-01: one file, but the same rule. A snapshot truncated by a crash is
       read as content by the next run, and every case it lost reads as a
       projection that never existed. Write beside it, then rename. */
    const snapText = JSON.stringify({
      note: "GENERATED by test-corpus.js --update-snapshot — DO NOT EDIT BY HAND. " +
            "It records the checksum of every projection of every declared corpus source, " +
            "so a refactor can be held to 'same input, same bytes' rather than to 'the " +
            "assertions still pass'. Regenerating it to make a red suite green defeats it.",
      engine: G.VERSION, count: ids.length, cases: now
    }, null, 2) + "\n";
    fs.writeFileSync(SNAP + ".tmp", snapText);
    fs.renameSync(SNAP + ".tmp", SNAP);
    console.log("  ! snapshot written: " + ids.length + " sources, engine " + G.VERSION);
    if (prev) console.log("  ! " + moved.length + " changed" +
                          (moved.length ? ": " + moved.slice(0, 12).join(", ") : ""));
    ok("SN-02", "snapshot regenerated (not a check)", null);
    return D.length;
  }

  let stored = null;
  try { stored = JSON.parse(fs.readFileSync(SNAP, "utf8")); }
  catch (e) {
    ok("SN-02", "the snapshot exists",
       "no .guidelines/.sources/corpus-snapshot.json — run: node scripts/test-corpus.js --update-snapshot");
    return D.length;
  }
  ok("SN-02", "the snapshot exists", null);

  const missing = ids.filter(id => !stored.cases[id]);
  const extra = Object.keys(stored.cases).filter(id => !now[id]);
  const drift = ids.filter(id => stored.cases[id] &&
    ["xml", "ast", "hgml"].some(k => stored.cases[id][k] !== now[id][k]));

  ok("SN-03", "no source lost or gained since the snapshot",
     (missing.length || extra.length)
       ? (missing.length ? "not in the snapshot: " + missing.join(", ") + ". " : "") +
         (extra.length ? "in the snapshot but no longer declared: " + extra.join(", ") : "")
       : null);

  /* D-05, the half that was missing. The snapshot already answers WHICH sources
     moved; what it never said is WHAT KIND of change it was, and that is the
     first question every time. A run where only `ast` moved is a store or a
     diagnostic; one where `xml` moved is the emitter; one where all three moved
     is the parser. Counted here rather than by hand, which is how it was done
     three times over this release. */
  const byKind = { xml: [], ast: [], hgml: [] };
  drift.forEach(id => ["xml", "ast", "hgml"].forEach(k => {
    if (stored.cases[id][k] !== now[id][k]) byKind[k].push(id);
  }));
  const shape = ["xml", "ast", "hgml"]
    .filter(k => byKind[k].length)
    .map(k => byKind[k].length + " " + k).join(", ");
  const reads = byKind.xml.length && byKind.ast.length && byKind.hgml.length
      ? "all three projections moved, which reads as the parser"
    : byKind.xml.length ? "the emitted document moved, which reads as the emitter"
    : byKind.ast.length ? "only the envelope moved, which reads as a store or a diagnostic"
    : "only the burn moved";
  ok("SN-04", "every projection is byte-identical to the snapshot",
     drift.length
       ? shape + " \u2014 " + reads + ". " +
         drift.slice(0, 8).map(id => id + " (" +
           ["xml", "ast", "hgml"].filter(k => stored.cases[id][k] !== now[id][k]).join(", ") + ")")
           .join(" | ") + (drift.length > 8 ? " (+" + (drift.length - 8) + " more)" : "")
       : null);

  return D.length;
}
const rSN = runSnapshotChecks();

/* ------------------------------------------------------------------ *
 * the app — the deliverable nothing was checking
 *
 * The README promised the app opens by double-clicking the HTML over file://.
 * That stopped being true when the module system moved to ESM, because a
 * browser refuses a `type="module"` script over file:// on CORS — and since the
 * HTML and CSS still load, the page draws and nothing responds, so it reads as
 * a frozen app rather than as a load error. Five gates were green throughout.
 *
 * These do not drive a browser; that would cost a dependency this repository
 * does not have. They check the cheaper thing that actually broke: whether the
 * documented way in still matches what the page requires.
 * ------------------------------------------------------------------ */
function runAppChecks() {
  console.log("\n--- the app — the documented way in ---");
  const D = [];
  const fsx = require("fs"), px = require("path");
  const ok = (id, name, why) => {
    if (why) { console.log("  \u2717 " + id + ": " + name); console.log("      " + why); failures.push(id); }
    else { console.log("  \u2713 " + id + ": " + name); D.push(id); }
  };
  const ROOT = px.resolve(__dirname, "..");
  let html = null, readme = null;
  try { html = fsx.readFileSync(px.join(ROOT, "glyph-engine-alias.html"), "utf8"); } catch (e) {}
  try { readme = fsx.readFileSync(px.join(ROOT, "README.md"), "utf8"); } catch (e) {}
  if (html === null || readme === null) {
    ok("AP-00", "the app and its README exist", "glyph-engine-alias.html or README.md not found");
    return D.length;
  }

  /* every script the page asks for is actually there */
  const srcs = [...html.matchAll(/<script[^>]*\ssrc="([^"]+)"/g)].map(m => m[1]);
  const absent = srcs.filter(s => !fsx.existsSync(px.join(ROOT, s)));
  ok("AP-01", "every script the page loads exists",
     absent.length ? "referenced and missing: " + absent.join(", ") : null);

  /* the one that would have caught it: modules and file:// cannot both be true */
  const usesModules = /<script[^>]*type="module"/.test(html);
  const tellsFileProtocol =
    /double-click\s+`?glyph-engine-alias\.html`?/i.test(readme) ||
    /built to open\s*\n?\s*over `file:\/\//i.test(readme);
  ok("AP-02", "the documented way in matches what the page requires",
     usesModules && tellsFileProtocol
       ? "the page loads ES modules, which a browser refuses over file://, while the README still says to open the HTML directly"
       : null);

  /* and the click the README promises has something behind it */
  const launcher = (readme.match(/Double-click `([^`]+)`/) || [])[1];
  ok("AP-03", "the launcher the README names exists",
     !launcher ? "the README names no launcher to double-click"
       : fsx.existsSync(px.join(ROOT, launcher)) ? null
       : "README says to double-click `" + launcher + "`, which is not in the repository");

  return D.length;
}
const rAP = runAppChecks();


/* ------------------------------------------------------------------ *
 * the command line — the OTHER documented way in
 *
 * AP-01..03 gate the app. Nothing gated the CLI, and the gap was the same
 * shape: until `--file` existed the engine had no filesystem entry point at
 * all, so `glyph-cli.js order.pgml` compiled the STRING "order.pgml" and
 * answered, confidently, about a filename. A silent wrong answer is the class
 * this release exists to remove, so the refusal is gated beside the feature.
 * ------------------------------------------------------------------ */
function runCliChecks() {
  console.log("\n--- the command line — the documented way in ---");
  const D = [];
  const fsx = require("fs"), px = require("path"), cp = require("child_process");
  const ok = (id, name, why) => {
    if (why) { console.log("  ✗ " + id + ": " + name); console.log("      " + why); failures.push(id); }
    else { console.log("  ✓ " + id + ": " + name); D.push(id); }
  };
  const ROOT = px.resolve(__dirname, "..");
  const CLI = px.join(ROOT, "scripts", "glyph-cli.js");
  const tmp = px.join(ROOT, ".cli-gate.pgml");
  const run = args => {
    try {
      return { out: cp.execFileSync(process.execPath, [CLI].concat(args),
                                   { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }), code: 0 };
    } catch (e) {
      return { out: String(e.stdout || "") + String(e.stderr || ""), code: e.status == null ? -1 : e.status };
    }
  };
  try {
    fsx.writeFileSync(tmp, "[crit`from a file`]", "utf8");

    /* CL-01 — the content is compiled, and it is the content and not the name */
    const r1 = run(["--file", tmp, "--xml"]);
    ok("CL-01", "--file compiles the file's content",
       r1.code === 0 && /<user-input>from a file<\/user-input>/.test(r1.out)
         ? null : "exit " + r1.code + ", output: " + JSON.stringify(r1.out.slice(0, 160)));

    /* CL-02 — the refusal, which is the half that keeps the wrong answer away */
    const r2 = run([tmp, "--xml"]);
    ok("CL-02", "a bare existing path is refused, never compiled as source",
       r2.code !== 0 && /--file/.test(r2.out) && !/<glyph-package/.test(r2.out)
         ? null : "exit " + r2.code + ", output: " + JSON.stringify(r2.out.slice(0, 160)));

    /* CL-03 — the old way in did not move */
    const r3 = run(["[crit`inline`]", "--xml"]);
    ok("CL-03", "source on the command line still compiles",
       r3.code === 0 && /<user-input>inline<\/user-input>/.test(r3.out)
         ? null : "exit " + r3.code + ", output: " + JSON.stringify(r3.out.slice(0, 160)));
  } finally {
    try { fsx.unlinkSync(tmp); } catch (e) { /* never existed, or already gone */ }
  }

  /* CL-04, CL-05 — the README and the CLI name the same flags. The coupling
     glyph-cli.js ↔ README.md is the one the history finds with no gate
     (INTAKE-VIRTUAL-PATH §7 and §18), so it gets one, in both directions */
  const cliSrc = fsx.readFileSync(CLI, "utf8");
  const readme = fsx.readFileSync(px.join(ROOT, "README.md"), "utf8");
  const parsed = new Set([...cliSrc.matchAll(/"(--[a-z][a-z-]*)"/g)].map(m => m[1]));
  const flagsIn = s => [...s.matchAll(/(?<![\w-])(--[a-z][a-z-]*)/g)].map(m => m[1]);
  const named = new Set(flagsIn(readme));
  const undocumented = [...parsed].filter(f => !named.has(f));
  ok("CL-04", "every flag glyph-cli.js parses is named in the README",
     undocumented.length ? "parsed and not in README.md: " + undocumented.join(" ") : null);
  const lines = readme.split("\n");
  const at = lines.findIndex(l => /^Modes:/.test(l));
  const modes = at === -1 ? [] : lines.slice(at, lines.findIndex((l, i) => i > at && !l.trim()));
  const claimed = new Set(flagsIn(lines.filter(l => /glyph-cli\.js/.test(l) || /^#+ `--/.test(l))
                                   .concat(modes).join("\n")));
  const unknown = [...claimed].filter(f => !parsed.has(f));
  ok("CL-05", "every flag the README gives glyph-cli.js is one it parses",
     at === -1 ? "README.md has no Modes: paragraph"
       : unknown.length ? "in README.md and not parsed: " + unknown.join(" ") : null);
  return D.length;
}
const rCL = runCliChecks();


/* ------------------------------------------------------------------ *
 * diagnostics that name the cause
 *
 * A message that describes a fix the author has already applied reads as the
 * engine not seeing the text. `TruncatedLiteral` said "Feche com ` antes" at a
 * point where the closing backtick was already there, one character further
 * right — so the rule (`]` ends a literal, under either quote, with no escape)
 * was unreadable from the only place it was reported.
 * ------------------------------------------------------------------ */
function runDiagWordingChecks() {
  console.log("\n--- diagnostics name the cause ---");
  const D = [];
  const ok = (id, name, why) => {
    if (why) { console.log("  ✗ " + id + ": " + name); console.log("      " + why); failures.push(id); }
    else { console.log("  ✓ " + id + ": " + name); D.push(id); }
  };
  const bare = s => String(s).replace(/<[^>]+>/g, "");
  const opts = { templates: TPL.templates, rules: RULESTORE,
                 expansions: require("../.guidelines/.sources/expansions.json") };

  const g = G.parse("[nt`a ] b`]", opts).gaps.filter(d => d.code === "TruncatedLiteral");
  ok("DG-01", "TruncatedLiteral is raised for a bracket inside a literal",
     g.length ? null : "a literal holding ] no longer reports TruncatedLiteral");
  if (g.length) {
    const msg = bare(g[0].msg);
    ok("DG-02", "its message names the character that ends the literal",
       /\]/.test(msg) ? null : "message does not mention ]: " + JSON.stringify(msg));
    ok("DG-03", "and does not prescribe a fix the author already applied",
       /feche com|close it with/i.test(msg)
         ? "message still says to close the literal, which the author did: " + JSON.stringify(msg)
         : null);
  } else { failures.push("DG-02", "DG-03"); }
  return D.length;
}
const rDG = runDiagWordingChecks();


/* ------------------------------------------------------------------ *
 * spellings — the two directions read the same table
 *
 * The inverse accepted `<note>` and answered NT while the forward parser
 * refused `[NOTE`. Measured before the fix: all 98 element names whose
 * spelling differs from the canonical were refused, so an author who read the
 * emitted document and wrote back what they saw was refused by an asymmetry
 * rather than by a decision. This gate is the whole class, not the two
 * instances that were reported.
 * ------------------------------------------------------------------ */
function runSpellingChecks() {
  console.log("\n--- spellings — forward and inverse read one table ---");
  const D = [];
  const ok = (id, name, why) => {
    if (why) { console.log("  ✗ " + id + ": " + name); console.log("      " + why); failures.push(id); }
    else { console.log("  ✓ " + id + ": " + name); D.push(id); }
  };
  const opts = { templates: TPL.templates, rules: RULESTORE,
                 expansions: require("../.guidelines/.sources/expansions.json") };
  const rev = G.elementCanonicalMap || {};

  /* SP-01 — every element the inverse emits is a spelling the parser takes */
  const refused = [];
  for (const el of Object.keys(rev)) {
    const spelled = el.toUpperCase().replace(/[^A-Z0-9]+/g, "");
    if (!spelled) continue;
    const c = G.classify(spelled);
    if (c.tier === "unknown" || c.canonical !== rev[el].canonical) refused.push(el + "->" + rev[el].canonical);
  }
  ok("SP-01", "every emitted element name is accepted as input",
     refused.length ? refused.length + " refused, e.g. " + refused.slice(0, 5).join(", ") : null);

  /* SP-02 — and nothing that already meant something changed meaning */
  const held = [["NT", "NT"], ["IN", "INS"], ["CRIT", "CRIT"], ["SUM", "SUM"], ["EX", "EX"]];
  const moved = held.filter(([input, want]) => G.classify(input).canonical !== want);
  ok("SP-02", "the spellings that already worked still mean the same",
     moved.length ? "moved: " + moved.map(m => m[0]).join(", ") : null);

  /* SP-03 — the hyphen stays the chain operator, and this must not steal it */
  const chained = G.toAST("[instead-of`x`]", opts).segments.flatMap(s => s.body)[0];
  ok("SP-03", "a hyphenated element name does not become one command",
     chained && chained.canonical === "INSTOF"
       ? "[instead-of] now parses as INSTOF; the hyphen is the chain operator and must stay one"
       : null);

  /* SP-04 — a retired element name is still read, both ways, and named (O10) */
  const wrote = G.parse("[skeptic'x']", opts);
  const fwd = wrote.segments[0] && wrote.segments[0].children[0];
  const back = G.fromXML(G.toXML("[skep'x']", opts).replace(/sceptic>/g, "skeptic>"), opts);
  ok("SP-04", "[skeptic and <skeptic> still read as SKEP, each with a note naming sceptic",
     !fwd || fwd.canonical !== "SKEP" ? "[skeptic no longer reads as SKEP"
       : !wrote.gaps.some(g => g.sev === "note" && g.code === "FormerElementName") ? "[skeptic reads, but nothing names [sceptic"
       : !/^\[skep'x'\]$/.test(back.src) ? "<skeptic> came back as " + JSON.stringify(back.src)
       : !back.diag.some(d => d.sev === "note" && d.code === "XmlFormerElement") ? "<skeptic> reads, but nothing names <sceptic>"
       : null);

  return D.length;
}
const rSP = runSpellingChecks();


/* ------------------------------------------------------------------ *
 * [raw] -- the verbatim fence, so Glyph can quote Glyph
 *
 * Measured: `]` ends a literal from inside, under EITHER quote, and no
 * escape exists -- backslash, doubling and &#93; were each tried and each
 * refused (the entity dies on the `;`, which is a separator). So a document
 * that quotes Glyph could not be written in Glyph. [logic] was the only
 * construct that carried a bracket through, and it then misread the content
 * as an expression and reported the commands inside as undefined variables.
 * ------------------------------------------------------------------ */
function runRawFenceChecks() {
  console.log("\n--- [raw] -- Glyph quoting Glyph ---");
  const D = [];
  const ok = (id, name, why) => {
    if (why) { console.log("  \u2717 " + id + ": " + name); console.log("      " + why); failures.push(id); }
    else { console.log("  \u2713 " + id + ": " + name); D.push(id); }
  };
  const opts = { templates: TPL.templates, rules: RULESTORE,
                 expansions: require("../.guidelines/.sources/expansions.json") };

  const quoted = "[sum`organized`[itr-core[ctx]]]";
  const src = "[raw]" + quoted + "[/raw]";
  const xml = G.toXML(src, opts);

  ok("RW-01", "a bracket survives the fence into the document",
     xml.indexOf("<raw>" + quoted.replace(/&/g, "&amp;").replace(/</g, "&lt;")) !== -1 ? null
       : "the quoted source is not carried verbatim: " + JSON.stringify(xml));

  const gaps = G.parse(src, opts).gaps;
  ok("RW-02", "the content is carried, not read",
     gaps.length === 0 && xml.indexOf("<needs") === -1 ? null
       : "diagnostics: " + gaps.map(g => g.sev + "/" + g.code).join(",") + " | " + JSON.stringify(xml));

  ok("RW-03", "it survives the XML round trip byte for byte",
     G.fromXML(xml, opts).src === src ? null
       : "came back as " + JSON.stringify(G.fromXML(xml, opts).src));

  ok("RW-04", "and the AST round trip too",
     G.fromAST(G.toAST(src, opts), opts).src === src ? null
       : "came back as " + JSON.stringify(G.fromAST(G.toAST(src, opts), opts).src));

  /* the refusal half: a fence left open is a fault, not a fence */
  ok("RW-05", "an unclosed fence is refused",
     G.parse("[raw][a]", opts).gaps.some(g => g.code === "UnclosedRaw" && g.sev === "fix") ? null
       : "no UnclosedRaw for a [raw] with no [/raw]");

  return D.length;
}
const rRW = runRawFenceChecks();


/* ------------------------------------------------------------------ *
 * the literal's role -- operand or result, said rather than inferred
 *
 * [alw`X`[get[ctx]]] and [alw[get[ctx]]`X`] emitted the same <user-input>
 * and differed only by sibling order, so a consumer had to INFER "before
 * the nest = operand, after = result" from position. The Regent ruled that
 * out: a value must arrive substituted, not deduced.
 * ------------------------------------------------------------------ */
function runLiteralRoleChecks() {
  console.log("\n--- the literal's role ---");
  const D = [];
  const ok = (id, name, why) => {
    if (why) { console.log("  \u2717 " + id + ": " + name); console.log("      " + why); failures.push(id); }
    else { console.log("  \u2713 " + id + ": " + name); D.push(id); }
  };
  const opts = { templates: TPL.templates, rules: RULESTORE,
                 expansions: require("../.guidelines/.sources/expansions.json") };

  const before = G.toXML("[alw`X`[get[ctx]]]", opts);
  const after  = G.toXML("[alw[get[ctx]]`X`]", opts);

  ok("RO-01", "a literal before a bracketed nest is the operand, and says nothing",
     /<user-input>X<\/user-input>/.test(before) ? null
       : "operand is not the unmarked default: " + JSON.stringify(before));

  ok("RO-02", "a literal after a bracketed nest names what came back",
     /<user-input role="result">X<\/user-input>/.test(after) ? null
       : "no role=\"result\": " + JSON.stringify(after));

  ok("RO-03", "the two positions no longer emit the same bytes",
     before !== after ? null
       : "operand and result still produce identical documents");

  /* GLOSSARY 0.1: [A-B] applies BOTH links to the same operand, so a literal
     after a chain link is that operand and not a result. E-01 is the vector
     that caught this -- [rtnl-go`...`] was briefly marked result. */
  ok("RO-04", "a chain link does not make the next literal a result",
     G.toXML("[rtnl-go`texto`]", opts).indexOf('role="result"') === -1 ? null
       : "a chain link is being read as a closed nest");

  /* the envelope is the source of truth: a fact the document carries must not
     be one the AST makes a reader re-derive */
  const lit = G.toAST("[alw[get[ctx]]`X`]", opts)
    .segments[0].body[0].body.filter(n => n.type === "Literal")[0];
  ok("RO-05", "the role travels in the AST envelope too",
     lit && lit.role === "result" ? null
       : "the envelope literal carries role=" + JSON.stringify(lit && lit.role));

  /* the operand of an IF travels as an attribute (decided 2026-09-27), and
     the first literal of a PT is its name (decided 2026-11-11, which retires
     the `n` of 2026-09-27), each only when it carries nothing else */
  const part = G.toXML("[block'b'[pt'1.1']]", opts), cond = G.toXML("[if'a > b'[ctx'x']]", opts);
  ok("RO-06", "the name of a part is name, the condition of an if is cond, and neither repeats as a child",
     !/<part name="1\.1"\/>/.test(part) ? "the part: " + JSON.stringify(part)
       : !/<if cond="a &gt; b">/.test(cond) || /<user-input>a &gt; b<\/user-input>/.test(cond) ? "the if: " + JSON.stringify(cond)
       : null);

  const kept = ["[sum'ready'[ctx]][if'ready']", "[if'']"].filter(s => / cond="/.test(G.toXML(s, opts)));
  ok("RO-07", "an operand that carries a reference, or no text, stays <user-input>",
     kept.length ? "moved anyway: " + kept.join(", ") : null);

  ok("RO-08", "an if with its condition asks for no condition",
     !G.parse("[if'x']", opts).gaps.some(g => g.code === "UnfilledSlot") ? null : "[if'x'] asked for the condition");

  const back = ["[pt'1.1']", "[if'a > b'[ctx'x']]"].map(s => [s, G.fromXML(G.toXML(s, opts), opts).src]).filter(([s, b]) => b !== s);
  ok("RO-09", "fromXML reads name and cond back as the literal",
     back.length ? back.map(([s, b]) => s + " came back as " + b).join("; ") : null);

  return D.length;
}
const rRO = runLiteralRoleChecks();


/* ------------------------------------------------------------------ *
 * bindings -- a command's operand names its result, and a reference resolves
 *
 * The Regent's rule, from glyph-variable-naming-system.pgml: "when a command
 * targets an object in context using text followed by orders, the result is
 * named after the input text". Measured before this existed: [var`get_data`]
 * and a path emitted the SAME <user-input>, so nothing in the document said
 * get_data bound anything, and nothing linked a use to its definition.
 * ------------------------------------------------------------------ */
function runBindingChecks() {
  console.log("\n--- bindings -- name and reference ---");
  const D = [];
  const ok = (id, name, why) => {
    if (why) { console.log("  \u2717 " + id + ": " + name); console.log("      " + why); failures.push(id); }
    else { console.log("  \u2713 " + id + ": " + name); D.push(id); }
  };
  const opts = { templates: TPL.templates, rules: RULESTORE,
                 expansions: require("../.guidelines/.sources/expansions.json") };

  const named = G.toXML("[sum`organized`[itr-core[ctx]]]", opts);
  ok("BD-01", "an operand plus a nest names the command's result",
     /<summary binds="organized">/.test(named) ? null
       : "no binds on a command that names its result: " + JSON.stringify(named));

  ok("BD-02", "a command carrying only a literal binds nothing",
     G.toXML("[nt`organized`]", opts).indexOf("binds=") === -1 ? null
       : "a bare operand was read as naming a result there is none of");

  /* scope is the whole glyph-package, so a reference in a LATER block
     resolves to a binding in an earlier one -- and would resolve the other
     way round too */
  const pair = G.toXML("[var`get_data`[get-find`~/d.json`]];[eval`get_data`]", opts);
  ok("BD-03", "a literal that is a bound name carries the reference",
     /<user-input ref="get_data">get_data<\/user-input>/.test(pair) ? null
       : "the use is not linked to the definition: " + JSON.stringify(pair));

  ok("BD-04", "the binding literal is not a reference to itself",
     (pair.match(/ref="get_data"/g) || []).length === 1 ? null
       : "the declaration was also marked as a use");

  /* [--germinate] expands to [skill`tree logic structure`[...]], and binding
     that sentence would put a pseudo-name in the document and let `ref` match
     on a coincidence of wording. A name has the shape of a name. */
  ok("BD-05", "prose is not a name",
     G.toXML("[--germinate`a`,`b`]", { ...opts, templates: TPL.templates })
       .indexOf('binds="tree logic structure"') === -1 ? null
       : "a sentence was bound as if it were an identifier");

  /* one name, one result: choosing between two would be the silent wrong
     answer this release exists to remove */
  ok("BD-06", "two commands naming one result is refused",
     G.parse("[var`x`[get[ctx]]];[sum`x`[itr[ctx]]]", opts)
       .gaps.some(g => g.code === "DuplicateBinding" && g.sev === "fix") ? null
       : "a name bound twice raised nothing");

  /* `[ref'nome']`, decided 2026-09-27: outside the [logic] fence, a name a
     reference writes and nothing binds asks for it, as UndefinedVariable does
     inside the fence; prose under REF is not a name */
  const loose = G.parse("[ref'nada']", opts), looseXml = G.toXML("[ref'nada']", opts);
  ok("BD-07", "a name a reference writes and nothing binds asks, with <needs var> beside the literal",
     !loose.gaps.some(g => g.code === "UnboundReference" && g.sev === "ask") ? "an unbound reference raised nothing"
       : !/<user-input>nada<\/user-input>\s*<needs var="nada">/.test(looseXml) ? "no <needs var> after the kept literal: " + JSON.stringify(looseXml)
       : null);

  const later = "[ref'a'][sum'a'[ctx]]";
  ok("BD-08", "a reference resolves to a binding written later, and asks nothing",
     !G.parse(later, opts).gaps.some(g => g.code === "UnboundReference") && /<user-input ref="a">a<\/user-input>/.test(G.toXML(later, opts)) ? null
       : "a reference to a later binding was not resolved");

  ok("BD-09", "prose under REF is not a name, and asks nothing",
     !G.parse("[ref'RFC 2119']", opts).gaps.some(g => g.code === "UnboundReference") && G.toXML("[ref'RFC 2119']", opts).indexOf("<needs var") === -1 ? null
       : "prose under REF was asked for as a name");

  ok("BD-10", "the way back drops the <needs var> the reference raised",
     G.fromXML(looseXml, opts).src === "[ref'nada']" ? null
       : "came back as " + JSON.stringify(G.fromXML(looseXml, opts).src));

  /* the envelope carries the names the XML writes (EMS-003 ORD-0003, the
     signed model's V6 b): a command's `binds`, and a literal's `ref` */
  const names = (env) => {
    const binds = [], refs = [];
    (function walk(ns) {
      (ns || []).forEach(n => {
        if (n.type === "Command" && n.binds) binds.push(n.binds);
        if ((n.type === "Literal" || n.type === "Raw") && n.ref) refs.push(n.ref);
        walk(n.body);
      });
    })([].concat(...env.segments.map(s => s.body)));
    return { binds, refs };
  };
  const pairEnv = names(G.toAST("[var`get_data`[get-find`~/d.json`]];[eval`get_data`]", opts));
  ok("BD-11", "the envelope carries the binding and the reference, and the binding literal is no reference",
     JSON.stringify(pairEnv) === JSON.stringify({ binds: ["get_data"], refs: ["get_data"] }) ? null
       : "the envelope says " + JSON.stringify(pairEnv));

  /* over every declared source, the envelope names what the XML names */
  {
    const esc = v => String(v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    const DECLARED = [].concat(POSITIVE, INCOMPLETE, INVALID, REGRESSION, LONG,
                               TEMPLATES, CONSTRAINTS, RULE_CASES, ORACLE_COVERAGE);
    let seen = 0, named = 0;
    const off = [];
    DECLARED.forEach(c => {
      if (!c || !c.id || typeof c.src !== "string") return;
      const O = c.opts ? { ...opts, ...c.opts } : opts;
      let x, e;
      try { x = G.toXML(c.src, O); e = G.toAST(c.src, O); } catch (err) { return; }
      seen++;
      const n = names(e);
      const xb = (x.match(/ binds="[^"]*"/g) || []).map(m => m.slice(8, -1)).sort();
      const xr = (x.match(/<user-input[^>]* ref="[^"]*"/g) || []).map(m => m.replace(/^.* ref="/, "").slice(0, -1)).sort();
      if (xb.length || xr.length) named++;
      if (JSON.stringify(n.binds.map(esc).sort()) !== JSON.stringify(xb) ||
          JSON.stringify(n.refs.map(esc).sort()) !== JSON.stringify(xr)) off.push(c.id);
    });
    ok("BD-12", "over every declared source the envelope names what the XML names — " +
                seen + " sources, " + named + " with a name",
       off.length ? "the envelope and the XML differ on " + off.join(", ") : null);
  }

  return D.length;
}
const rBD = runBindingChecks();

/* ------------------------------------------------------------------ *
 * graph -- the graph of a package, derived from the tree alone
 *
 * EMS-003 ORD-0003, on the signed model of INTAKE-2D-VIEW.md §6: the page
 * derives the graph from the envelope (V6 b), and the 2D view draws nothing
 * else. So it is a function of the tree, the tree comes back from it, and
 * each connector of the signed table has a case that shows it.
 * ------------------------------------------------------------------ */
function runGraphChecks() {
  console.log("\n--- graph -- the package as nodes, frames and connectors ---");
  const D = [];
  const ok = (id, name, why) => {
    if (why) { console.log("  \u2717 " + id + ": " + name); console.log("      " + why); failures.push(id); }
    else { console.log("  \u2713 " + id + ": " + name); D.push(id); }
  };
  const opts = { templates: TPL.templates, rules: RULESTORE,
                 expansions: require("../.guidelines/.sources/expansions.json") };
  const DECLARED = [].concat(POSITIVE, INCOMPLETE, INVALID, REGRESSION, LONG,
                             TEMPLATES, CONSTRAINTS, RULE_CASES, ORACLE_COVERAGE)
    .filter(c => c && c.id && typeof c.src === "string");
  const envs = [];
  DECLARED.forEach(c => {
    try { envs.push([c.id, G.toAST(c.src, c.opts ? { ...opts, ...c.opts } : opts)]); } catch (e) { /* a pinned throw */ }
  });

  const unstable = [], unbuilt = [], spanless = [];
  let inherited = 0;
  envs.forEach(([id, e]) => {
    const a = JSON.stringify(graphOf(e)), b = JSON.stringify(graphOf(JSON.parse(JSON.stringify(e))));
    if (a !== b) unstable.push(id);
    if (JSON.stringify(envelopeOf(JSON.parse(a))) !== JSON.stringify(e)) unbuilt.push(id);
    const items = JSON.parse(a).nodes.concat(JSON.parse(a).containers);
    if (items.some(n => n.kind !== "Segment" && n.kind !== "Truncated" && !n.at)) spanless.push(id);
    inherited += items.filter(n => n.inherited).length;
  });
  ok("GR-01", "every declared source gives the same graph twice, byte for byte — " + envs.length + " sources",
     unstable.length ? "differs on " + unstable.join(", ") : null);
  ok("GR-02", "the envelope is rebuilt from the graph, byte for byte, for every declared source",
     unbuilt.length ? "not rebuilt on " + unbuilt.join(", ") : null);
  ok("GR-03", "every node and frame points at the source: its own span, or the invocation's inside an expansion — " +
              inherited + " nodes take the invocation's",
     spanless.length ? "a node with no span on " + spanless.join(", ") : null);

  const CASES = { nest: "[rwk[ctx]]", chain: "[ins-rwk]", item: "[rwk],[fmt]", sequence: "[rwk][fmt]",
                  reference: "[sum'x'[ctx]][ref'x']", result: "[rwk[ctx]'r']", call: "[--t=[ctx]][--t]" };
  const unseen = CONNECTORS.filter(t => !graphOf(G.toAST(CASES[t], opts)).connectors.some(c => c.type === t));
  ok("GR-04", "each connector of the signed table has a case that shows it — " + CONNECTORS.join(", "),
     unseen.length ? "no case shows " + unseen.join(", ") : null);

  const framed = graphOf(G.toAST("[block'b'[pt'p'[rwk]]]", opts));
  const pt = framed.containers.find(c => c.data.canonical === "PT");
  const rwk = framed.nodes.find(n => n.data.canonical === "RWK");
  ok("GR-05", "a section, a block and a part are frames that hold what they contain, with no nest into them",
     !pt || !rwk || rwk.parent !== pt.id ? "the part does not hold the command"
       : framed.connectors.some(c => c.type === "nest") ? "a frame's child is linked by a nest" : null);

  const attached = graphOf(G.toAST("[rwk'x']", opts));
  const lit = attached.nodes.find(n => n.kind === "Literal");
  ok("GR-06", "an operand literal is attached to its command, not linked",
     !lit || attached.nodes.find(n => n.id === lit.parent).data.canonical !== "RWK" ? "the literal hangs elsewhere"
       : attached.connectors.some(c => c.from === lit.id || c.to === lit.id) ? "a connector touches the operand" : null);

  const odd = G.toAST("[rwk[ctx]]", opts);
  odd.segments[0].body[0].body[0].origin = "sideways";
  let thrown = null;
  try { graphOf(odd); } catch (e) { thrown = e.code; }
  ok("GR-07", "a tree edge of a kind the table does not name is refused by name",
     thrown === "UnknownEdge" ? null : "answered " + JSON.stringify(thrown));

  /* a diagnostic lands on the node its span is; without a span, on the
     package. The engine gives few spans yet (INTAKE-DIAG-SPANS.md): each
     one it gives moves onto its node with no change here. */
  const asked = G.toAST("[cmp]", opts);
  const cmpAt = asked.segments[0].body[0].at;
  asked.diagnostics.push({ code: "Probe", severity: "ask", label: "probe", message: "probe", at: { s: cmpAt.s, e: cmpAt.e } });
  const m = graphOf(asked).marks;
  const placed = m[m.length - 1], loose = m[0];
  let withSpan = 0, all = 0;
  envs.forEach(([, e]) => (e.diagnostics || []).forEach(d => { all++; if (d.at) withSpan++; }));
  ok("GR-08", "a diagnostic lands on its node by span, an ask there is a socket, and one with no span lands on the package — " +
              withSpan + " of " + all + " corpus diagnostics carry a span today",
     placed.node !== "n1" || placed.socket !== true ? "the spanned ask landed as " + JSON.stringify(placed)
       : loose.node !== null || loose.socket !== false ? "the spanless diagnostic landed as " + JSON.stringify(loose) : null);

  return D.length;
}
const rGR = runGraphChecks();

/* ------------------------------------------------------------------ *
 * plane -- the 2D view, read only (EMS-003 ORD-0004)
 *
 * What the browser shows is measured in the browser, at the Order's close;
 * what the drawing promises is held here, over every declared source: the
 * plane draws the whole graph, the same picture twice, a walk that reaches
 * every stop, a text for each, and nothing written back.
 * ------------------------------------------------------------------ */
function runPlaneChecks() {
  console.log("\n--- plane -- the read-only view ---");
  const D = [];
  const ok = (id, name, why) => {
    if (why) { console.log("  \u2717 " + id + ": " + name); console.log("      " + why); failures.push(id); }
    else { console.log("  \u2713 " + id + ": " + name); D.push(id); }
  };
  const opts = { templates: TPL.templates, rules: RULESTORE,
                 expansions: require("../.guidelines/.sources/expansions.json") };
  const DECLARED = [].concat(POSITIVE, INCOMPLETE, INVALID, REGRESSION, LONG,
                             TEMPLATES, CONSTRAINTS, RULE_CASES, ORACLE_COVERAGE)
    .filter(c => c && c.id && typeof c.src === "string");
  const count = (svg, re) => (svg.match(re) || []).length;
  const short = [], twice = [], walked = [], unsaid = [], wrote = [];
  let sources = 0, stops = 0;
  DECLARED.forEach(c => {
    let e;
    try { e = G.toAST(c.src, c.opts ? { ...opts, ...c.opts } : opts); } catch (err) { return; }
    sources++;
    const g = graphOf(e), before = JSON.stringify(g);
    const L = layout(g), svg = render(g, L, null);
    if (count(svg, /class="pn[ "]/g) + count(svg, /class="pchip"/g) !== g.nodes.length + g.containers.length ||
        count(svg, /class="pf /g) !== g.containers.length || count(svg, /class="pc pc-/g) !== g.connectors.length) short.push(c.id);
    if (render(graphOf(e), layout(graphOf(e)), null) !== svg) twice.push(c.id);
    const order = walkOrder(g, L);
    stops += order.length;
    if (new Set(order).size !== order.length || order.length !== L.rows.length + g.connectors.length) walked.push(c.id);
    if (/aria-label=""/.test(svg)) unsaid.push(c.id);
    if (JSON.stringify(g) !== before) wrote.push(c.id);
  });
  ok("PL-01", "every declared source draws every node, frame and connector of its graph — " + sources + " sources",
     short.length ? "something left out on " + short.join(", ") : null);
  ok("PL-02", "the same source is the same picture",
     twice.length ? "a second drawing differs on " + twice.join(", ") : null);
  ok("PL-03", "the walk reaches every row and every connector once — " + stops + " stops",
     walked.length ? "the walk misses or repeats on " + walked.join(", ") : null);
  ok("PL-04", "every row and every connector carries the text a screen reader says",
     unsaid.length ? "an empty text on " + unsaid.join(", ") : null);
  ok("PL-05", "the view writes nothing: the graph is the same after it is drawn",
     wrote.length ? "the graph changed on " + wrote.join(", ") : null);

  const pairs = CONNECTORS.map(t => STYLE[t].dash + "|" + STYLE[t].end);
  const key = legend();
  const unnamed = CONNECTORS.filter(t => key.indexOf(">" + t + "</span>") === -1);
  ok("PL-06", "each connector type has a stroke and an end mark of its own, and the legend names all seven",
     new Set(pairs).size !== CONNECTORS.length ? "two types share a stroke and an end mark"
       : unnamed.length ? "the legend leaves out " + unnamed.join(", ") : null);

  const marked = graphOf(G.toAST("[on][rwk]", opts));
  const msvg = render(marked, layout(marked), null);
  ok("PL-07", "a node a diagnostic lands on is marked by its severity, and says it",
     !/class="pn sev-note"[^>]*aria-label="[^"]*note: UnmatchedOnMode/.test(msvg) ? "no note ring that says its code"
       : !/<rect class="ring"/.test(msvg) ? "no ring drawn" : null);

  const moved = layout(marked, { n2: { x: 500, y: 400 } });
  ok("PL-08", "where a position is stored, the stored one wins over the computed row",
     moved.row.n2.x !== 500 || moved.row.n2.y !== 400 ? "the row stayed at " + moved.row.n2.x + "," + moved.row.n2.y : null);

  /* EMS-004 ORD-0007, PS-8 c: the first [pin is a link of the chain and pins
     nothing of its own, so the text of the second stays on the second */
  const two = graphOf(G.toAST("[rev'a'][nt-pin][pin-rev]", opts));
  const pinsOn = two.nodes.filter(n => n.data.canonical === "PIN").map(n => n.id);
  const by = pinsOf(two, { 1: "pins rev · line 1: [rev'a\npins <b>" });
  const psvg = render(two, layout(two), null, null, by), bare = render(two, layout(two), null);
  ok("PL-09", "the tile of a PIN shows what it pins on hover and says it to a screen reader, and no other tile does",
     pinsOn.length !== 2 ? "the source writes " + pinsOn.length + " [pin"
       : Object.keys(by).join() !== pinsOn[1] ? "the text is on " + Object.keys(by).join()
       : psvg.indexOf("<title>pins rev · line 1: [rev'a\npins &lt;b&gt;</title>") === -1 ? "no title on the tile"
       : !/aria-label="[^"]*pins rev · line 1: \[rev'a; pins &lt;b&gt;"/.test(psvg) ? "not said to a screen reader"
       : count(psvg, /<title>/g) - count(bare, /<title>/g) !== 1 ? "a tile that is no PIN shows it" : null);

  /* EMS-003 ORD-0006, the answers of 2026-12-26: PV-1 a, PV-3 a and V4 */
  const src = "[block'b'[rev'a.txt'][nt'x'[ctx'y']][rev'a.txt']]";
  const keyed = s => { const g = graphOf(G.toAST(s, opts)); return { g, keys: keysOf(g) }; };
  const one = keyed(src), names = Object.values(one.keys);
  const beside = Object.values(keyed(src.replace("[rev", "[tgt'new'][rev")).keys);
  ok("PL-10", "a node is called by its own name and literals, a second alike by its number, and an edit beside it leaves the name standing",
     new Set(names).size !== names.length ? "two nodes share a name"
       : ["block'b'", "rev'a.txt'", "rev'a.txt'#2", "nt'x'", "ctx'y'"].some(k => !names.includes(k)) ? names.join(" · ")
       : names.some(k => !beside.includes(k)) ? "an edit renamed " + names.filter(k => !beside.includes(k)).join(" · ") : null);
  const idOf = k => Object.keys(one.keys).find(id => one.keys[id] === k);
  const was = layout(one.g), now = layout(one.g, { [idOf("nt'x'")]: { x: 300, y: 200 } });
  const by1 = (k, a) => now.row[idOf(k)][a] - was.row[idOf(k)][a];
  ok("PL-11", "what a moved node holds moves with it, and nothing else does",
     now.row[idOf("nt'x'")].x !== 300 || now.row[idOf("nt'x'")].y !== 200 ? "the node did not move"
       : by1("ctx'y'", "x") !== by1("nt'x'", "x") || by1("ctx'y'", "y") !== by1("nt'x'", "y") ? "what it holds stayed behind"
       : by1("rev'a.txt'#2", "x") || by1("block'b'", "y") ? "another node moved" : null);
  const at = { "nt'x'": { x: 1, y: 2 } }, fronted = withPositions(src, at);
  const other = "---\n{\"note\": 1}\n---\n" + src;
  ok("PL-12", "a source takes its places at its head and gives them back, and what else its front-matter holds stays",
     JSON.stringify(frontOf(fronted).conf.positions) !== JSON.stringify(at) || frontOf(fronted).rest !== src ? "the places do not come back"
       : withPositions(fronted, {}) !== src ? "an empty front-matter stays"
       : frontOf(withPositions(withPositions(other, at), {})).conf.note !== 1 ? "the rest was lost"
       : frontOf(src) || frontOf("---\nprose\n---\n" + src) ? "prose read as front-matter" : null);

  /* the reading order of 2026-12-30: left to right, then top to bottom */
  const unread = [], over = [];
  DECLARED.forEach(c => {
    let e;
    try { e = G.toAST(c.src, c.opts ? { ...opts, ...c.opts } : opts); } catch (err) { return; }
    const g = graphOf(e), L = layout(g), up = {};
    g.containers.concat(g.nodes).forEach(n => { up[n.id] = n.parent; });
    const last = {};
    L.rows.forEach(r => {
      const p = L.row[up[r.id]], was = last[up[r.id]];
      if (p && !p.frame && r.x <= p.right) unread.push(c.id + " " + r.id);
      if (p && p.frame && was && !(r.y > was.y || (r.y === was.y && r.x > was.right))) unread.push(c.id + " " + r.id);
      last[up[r.id]] = r;
    });
    const line = L.rows.slice().sort((a, b) => a.y - b.y);
    line.forEach((a, i) => {
      for (let j = i + 1; j < line.length && line[j].y < a.y + 24; j++)
        if (a.x < line[j].right && line[j].x < a.right) over.push(c.id + " " + a.id + "/" + line[j].id);
    });
  });
  const flat = graphOf(G.toAST("[nt'a'][nt'b'][nt'c']", opts)), fl = layout(flat).rows.filter(r => !r.frame);
  const long = layout(graphOf(G.toAST("[nt'a long note of some width']".repeat(12), opts))).rows.filter(r => !r.frame);
  ok("PL-13", "the plane is read left to right, then top to bottom, and no node stands on another",
     unread.length ? "out of order: " + unread.slice(0, 6).join(", ")
       : over.length ? "on top of another: " + over.slice(0, 6).join(", ")
       : new Set(fl.map(r => r.y)).size !== 1 ? "three short notes do not share a line"
       : new Set(long.map(r => r.y)).size < 2 ? "a long package never goes on to a next line" : null);

  return D.length;
}
const rPL = runPlaneChecks();

/* ------------------------------------------------------------------ *
 * The EMS surface (EMS-004 ORD-0005): what the page builds from the
 * answers of `/orders`, held with no page; the routes themselves are held in
 * rust/crates/glyph-cli/tests/series.rs.
 * ------------------------------------------------------------------ */
function runSeriesChecks() {
  console.log("\n--- the EMS surface ---");
  const fsx = require("fs"), px = require("path");
  const ROOT = px.resolve(__dirname, "..");
  const D = [];
  const ok = (id, name, why) => {
    if (why) { console.log("  \u2717 " + id + ": " + name); console.log("      " + why); failures.push(id); }
    else { console.log("  \u2713 " + id + ": " + name); D.push(id); }
  };
  const words = k => k;
  ok("SF-01", "a new Order takes the number --bundle gives it, over a gap too",
     nextOrder([]) !== "ORD-0001" || nextOrder(["ORD-0001", "ORD-0007", "notes"]) !== "ORD-0008" ||
     nextOrder(["ORD-0001", "queued/ORD-0006"]) !== "ORD-0007"
       ? nextOrder([]) + ", " + nextOrder(["ORD-0001", "ORD-0007", "notes"]) : null);

  /* the skeleton, for every series of the repository, read by the engine */
  const bad = [];
  ["EMS-001", "EMS-002", "EMS-003", "EMS-004"].forEach(id => {
    const dir = px.join(ROOT, ".guidelines", ".orders", id);
    const orders = fsx.readdirSync(dir).filter(n => /^ORD-\d{4}$/.test(n));
    const src = skeleton({ id: id, orders: orders, spec: "x", ems: fsx.readFileSync(px.join(dir, "EMS.json"), "utf8") },
                         "/home/someone/glyph/.guidelines/.orders");
    const env = G.toAST(src, { templates: TPL.templates, rules: RULESTORE });
    const fix = env.diagnostics.filter(d => d.severity === "fix");
    const holes = env.diagnostics.filter(d => d.code === "PlaceholderPending").length;
    if (fix.length || holes !== 4 || !src.includes("'" + nextOrder(orders) + "-") || !src.includes("[ref'EMS']") ||
        src.includes("/home/") || !src.includes("'.guidelines/.orders/" + id + "/" + id + ".pgml'"))
      bad.push(id + ": " + (fix[0] ? fix[0].message : holes + " holes"));
  });
  ok("SF-02", "a new Order declares its series' pattern and claim, asks for what only its author knows, and names no path of the machine",
     bad.length ? bad.join("; ") : null);

  const entry = { order: "ORD-0002", path: "NEM/ORD-0002", findings: [{ code: "C", message: "claims <EMS>" }], proposes: "NEM" };
  const list = { folder: "f", series: [{ id: "EMS-003", title: "the 2D <view>" }, { id: "EMS-004", title: null }],
                 loose: ["ORD-2026-08-30-01"], nem: ["ORD-0001", "ORD-0002"], repair: [{ at: "NEM", orders: [entry] }] };
  const st = { list: list, open: { id: "EMS-003", orders: ["ORD-0001"], spec: "x" }, menu: null, dest: null, said: null, pending: null };
  const plain = view(st, words), menu = view({ ...st, menu: entry.path }, words),
        dest = view({ ...st, menu: entry.path, dest: entry.path }, words);
  ok("SF-03", "a series is shown by its title, escaped, and by its id where it has none; the loose Orders and NEM's beside it",
     !plain.includes("the 2D &lt;view&gt;") || plain.includes("<view>") || !/class="nm">EMS-004</.test(plain) ||
     !plain.includes('data-path="ORD-2026-08-30-01"') || !plain.includes('data-path="NEM/ORD-0001"') ||
     !plain.includes('data-path="EMS-003/ORD-0001"') ? "the list lacks one of them" : null);
  ok("SF-04", "a misplaced Order says why, and its menu disables all but -Repair-, down to Destination...",
     !plain.includes("claims &lt;EMS&gt;") || plain.includes("-Repair-") ||
     !/data-do="load"[^>]*disabled/.test(menu) || !menu.includes("-Repair-") || !/data-do="dest"[^>]*role="menuitem">/.test(menu) ||
     menu.includes('data-do="move"') || !dest.includes('data-do="move"') || !dest.includes('data-do="remove"') ||
     !dest.includes('data-do="add"') ? "the menu is not the one drawn on 2026-11-22" : null);
  ok("SF-05", "Move to offers every series, and where it is only when the queue proposes it; Add to EMS the series alone",
     destinations(list, entry).join() !== "EMS-003,EMS-004,NEM" || destinations(list, entry, true).join() !== "EMS-003,EMS-004" ||
     destinations(list, { ...entry, home: "EMS-003" }).join() !== "EMS-004,NEM" ? destinations(list, entry).join() : null);
  const said = { code: 0, out: "moves <it>", err: "" };
  const dry = view({ ...st, said: said, pending: { what: "repair", q: {} } }, words), done = view({ ...st, said: said }, words);
  ok("SF-06", "what would be written is shown and confirmed, never assumed, and a refused bundle offers the repair",
     !dry.includes("moves &lt;it&gt;") || !dry.includes('data-do="yes"') || done.includes('data-do="yes"') ||
     !view({ ...st, said: { code: 2, out: "", err: "x\nrepair: run again" } }, words).includes('data-do="adapt"') ||
     view({ ...st, said: { code: 2, out: "", err: "x" } }, words).includes('data-do="adapt"') ? "a confirmation is missing or unasked" : null);

  /* the categories (ST-1 a, ST-2 a, ST-4 a) */
  const stray = { order: "EMS-004", path: "EMS-004", findings: [{ code: "SeriesState", message: "in no category" }], proposes: "open" };
  const kept = { ...list, series: [{ id: "EMS-003", title: "a", state: "closed" }, { id: "EMS-004", title: "b", state: null }],
                 nem: ["ORD-0001", "ORD-0002", "on-hold/ORD-0003"], repair: list.repair.concat({ at: "EMS-004", orders: [stray] }) };
  const cat = { ...st, list: kept, open: { id: "EMS-003", orders: ["ORD-0001", "queued/ORD-0006"], spec: "x" } };
  const shown = view(cat, words), loose = view({ ...cat, menu: entry.path, dest: entry.path }, words),
        ems = view({ ...cat, menu: "EMS-004", dest: "EMS-004" }, words);
  const tag = (html, path) => (new RegExp('data-path="' + path + '"><span class="nm">[^<]*</span><span class="own">([^<]*)<').exec(html) || [])[1];
  ok("SF-07", "a series shows its category, and an Order the one its folder says; at the top it says none",
     !/srState">closed</.test(shown) || tag(shown, "EMS-003/queued/ORD-0006") !== "open" || tag(shown, "NEM/on-hold/ORD-0003") !== "on-hold" ||
     tag(shown, "EMS-003/ORD-0001") !== undefined || categoryOf("EMS-003/ORD-0001") !== null ? "a category is wrong or missing" : null);
  ok("SF-08", "Move to category stands for a misplaced EMS and a loose ORD alone, and writes a state or a folder of NEM",
     !loose.includes('value="NEM/rework">rework<') || !loose.includes('value="NEM">closed<') ||
     !ems.includes('value="rework">rework<') || !ems.includes('data-do="category"') || ems.includes('data-do="remove"') ||
     !ems.includes("srMisplacedEms") ||
     view({ ...cat, list: { ...kept, repair: [{ at: "EMS-003", orders: [{ ...entry, path: "EMS-003/ORD-0001" }] }] },
            menu: "EMS-003/ORD-0001", dest: "EMS-003/ORD-0001" }, words).includes('data-do="category"')
       ? "the menu offers it where it should not, or not where it should" : null);

  /* EMS-003 ORD-0006, the val "the series": every Order and every declared edge,
     counted against the bundles of the repository */
  const off = [];
  let drawnOrders = 0, drawnEdges = 0;
  ["EMS-001", "EMS-002", "EMS-003", "EMS-004"].forEach(id => {
    const dir = px.join(ROOT, ".guidelines", ".orders", id), held = [];
    ["", "on-hold", "open", "queued", "rework"].forEach(at => {
      const from = px.join(dir, at);
      if (!fsx.existsSync(from)) return;
      fsx.readdirSync(from).filter(n => /^ORD-\d{4}$/.test(n)).forEach(n => held.push({
        path: at ? at + "/" + n : n, name: n + "-x",
        relates: JSON.parse(fsx.readFileSync(px.join(from, n, n + ".manifest.json"), "utf8")).relates || [] }));
    });
    const html = seriesPlane({ id: id, title: "a <b>", held: held }, {}, words);
    const nodes = (html.match(/data-do="load"/g) || []).length, edges = (html.match(/data-kind="/g) || []).length;
    const wanted = held.reduce((n, h) => n + h.relates.length, 0);
    drawnOrders += nodes; drawnEdges += edges;
    if (nodes !== held.length || edges !== wanted || html.includes("srAway") || html.includes("<b>"))
      off.push(id + ": " + nodes + " of " + held.length + " Orders, " + edges + " of " + wanted + " edges");
  });
  ok("SF-10", "the plane of a series draws every Order and every edge its bundles declare — " + drawnOrders + " Orders, " + drawnEdges + " edges",
     off.length ? off.join("; ") : drawnOrders < 60 || drawnEdges < 9 ? "nearly nothing was drawn" : null);

  const related = { id: "EMS-009", title: "t", spec: "x", held: [
    { path: "ORD-0002", name: "ORD-0002-b", relates: [{ order: "EMS", kind: "reference", reason: "" }, { order: "ORD-0001", kind: "derive-from", reason: "why <it>" }] },
    { path: "open/ORD-0003", name: null, relates: [{ order: "ORD-0099", kind: "override", reason: "" }] },
    { path: "ORD-0001", name: "ORD-0001-a", relates: [] }] };
  const graph = seriesGraph(related), held = { "EMS-009/ORD-0001": { findings: [{ message: "strays" }] } };
  const drawing = seriesPlane(related, held, words);
  ok("SF-11", "an edge ends on the Order it names, on the series, or on a node that says it is not here; a misplaced Order says why and does not load",
     graph.nodes.map(n => n.id).join() !== "EMS-009,ORD-0001,ORD-0002,open/ORD-0003,ORD-0099" ? graph.nodes.map(n => n.id).join()
       : graph.edges.map(e => e.from + ">" + e.to).join() !== "ORD-0002>EMS-009,ORD-0002>ORD-0001,open/ORD-0003>ORD-0099" ? "an edge ends elsewhere"
       : !drawing.includes("derive-from → ORD-0001-a: why &lt;it&gt;") || !drawing.includes("ORD-0003 · open") || !drawing.includes("ORD-0099; srAway") ? "a node does not say it"
       : !/sev-fix" data-node="ORD-0001" role="img"[^>]*aria-label="[^"]*strays/.test(drawing) ? "the misplaced Order loads or is silent"
       : new Set(Object.values(KINDS).map(k => k.dash + k.end)).size !== 6 ? "two kinds look the same" : null);
  const planed = view({ ...cat, plane: true, open: { ...related, id: "EMS-003", orders: ["ORD-0001"] } }, words);
  ok("SF-12", "an open series shows its list or its plane, and the way to the other",
     !planed.includes("plane-svg") || !planed.includes(">srList<") || shown.includes("plane-svg") || !shown.includes(">srPlane<") ? "the card shows the wrong one" : null);

  /* the answers of 2026-12-26: EM-1 a to EM-4 b */
  const none = view({ refused: "NoFolder" }, words), kept4 = { ...cat, open: { ...cat.open, drafts: ["ORD-0009"] } };
  const drafted = view(kept4, words), loaded = view({ ...kept4, loaded: { series: "EMS-003", order: "ORD-0001" } }, words);
  ok("SF-13", "with no folder open the page asks for one; a series is started, an Order is saved only where it was loaded, and the drafts are listed",
     !/class="srPath"/.test(none) || !/data-do="folder"/.test(none) ? "it does not ask for the folder"
       : !/data-do="series"/.test(drafted) || /class="srName"/.test(drafted) || !/class="srName"/.test(view({ ...kept4, start: true }, words)) ? "no way to start a series"
       : /data-do="save"/.test(drafted) || !/data-do="save"/.test(loaded) || /data-do="save"/.test(view({ ...kept4, loaded: { series: "EMS-001", order: "ORD-0001" } }, words)) ? "the save stands elsewhere"
       : !drafted.includes('data-path="EMS-003/drafts/ORD-0009"') || shown.includes("/drafts/") ? "the drafts are not listed" : null);
  const nine = { id: "EMS-003", orders: ["ORD-0008"] };
  const named = [["[block'ORD-0012-a'", null], ["[block'free_name' x", null], ["[nt[ctx]]", null], ["[block'ORD-0012-a'", { series: "EMS-003", draft: "mine" }],
    ["[block'ORD-0012-a'", { series: "EMS-001", draft: "mine" }]].map(([src, from]) => draftName(src, from, nine)).join();
  ok("SF-14", "a draft keeps the name it was loaded by, else takes the Order's number, the name it declares, or the next number",
     named === "ORD-0012,free_name,ORD-0009,mine,ORD-0012" ? null : named);

  const kept6 = JSON.stringify({ positions: { "ORD-0001": { "nt'x'": { x: 1, y: 2 } } } });
  ok("SF-15", "the places of an Order are read from the EMS.json of its series, and none where it holds none",
     placesOf(kept6, "ORD-0001")["nt'x'"].x !== 1 || [placesOf(kept6, "ORD-0002"), placesOf("{}", "ORD-0001"), placesOf(null, "ORD-0001")]
       .some(p => JSON.stringify(p) !== "{}") ? "not as stored" : null);

  /* EMS-004 ORD-0006, SC-4 a and SC-5 a: the palette of the conventions, read from the stylesheet */
  const css = require("fs").readFileSync(require("path").resolve(__dirname, "../glyph-engine.css"), "utf8");
  const tokens = body => Object.fromEntries([...body.matchAll(/--([a-z0-9-]+):(#[0-9a-f]{6})/g)].map(m => [m[1], m[2]]));
  const system = tokens((/:root \{([^}]*)\}/.exec(css) || [])[1] || "");
  const themes = (css.match(/--ink:/g) || []).length, asks = /prefers-color-scheme|data-theme/.test(css);
  const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const chroma = hex => Math.max(...rgb(hex)) - Math.min(...rgb(hex));
  const light = hex => rgb(hex).map(v => v / 255).map(v => v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4))
    .reduce((n, v, i) => n + v * [0.2126, 0.7152, 0.0722][i], 0);
  const contrast = (a, b) => (Math.max(light(a), light(b)) + 0.05) / (Math.min(light(a), light(b)) + 0.05);
  const grounds = ["ink", "surface", "surface-2", "surface-3"];
  const inks = Object.keys(system).filter(k => !grounds.includes(k) && !/^line/.test(k));
  const grey = inks.filter(k => chroma(system[k]) < 64);
  const faint = inks.flatMap(k => grounds.filter(g => contrast(system[k], system[g]) < 4.5).map(g => k + " on " + g));
  ok("SF-09", "the page has one theme, black whatever the system asks, and no text of it is greyish or under 4.5:1",
    system.ink !== "#000000" || !inks.length || grey.length || faint.length || themes !== 1 || asks
      ? JSON.stringify({ ink: system.ink, grey, faint, themes, asks }) : null);
  return D.length;
}
const rSF = runSeriesChecks();

/* ------------------------------------------------------------------ *
 * shell -- the navigation, the profiles and the packages of the app
 * (EMS-004 ORD-0006, the Regent's word of 2026-12-30)
 *
 * What the page shows and stores in a browser is measured there; what the
 * three modules promise is held here, with a storage of the test's own.
 * ------------------------------------------------------------------ */
function runShellChecks() {
  console.log("\n--- shell -- sections, profiles and packages ---");
  const D = [];
  const ok = (id, name, why) => {
    if (why) { console.log("  \u2717 " + id + ": " + name); console.log("      " + why); failures.push(id); }
    else { console.log("  \u2713 " + id + ": " + name); D.push(id); }
  };
  const read = f => require("fs").readFileSync(path.resolve(__dirname, "..", f), "utf8");
  const html = read("glyph-engine-alias.html"), ui = read("scripts/glyph-ui.js");
  const t = k => k;

  const cards = [...html.matchAll(/<details class="card" data-lsid="([^"]+)"([^>]*)>/g)];
  const placed = cards.map(m => [m[1], (/data-in="([^"]+)"/.exec(m[2]) || ["", ""])[1].split(" ").filter(Boolean)]);
  const lost = placed.filter(c => !c[1].length || c[1].some(s => !SECTIONS.includes(s))).map(c => c[0]);
  const bare = SECTIONS.filter(s => !placed.some(c => c[1].includes(s)));
  ok("NV-01", "every card belongs to a section of the menu, and every section has a card",
     lost.length ? "in no section: " + lost.join(", ") : bare.length ? "empty: " + bare.join(", ") : null);
  const keys = SECTIONS.flatMap(s => ["nv_" + s, "nd_" + s]).concat(AREAS.map(a => "nvA_" + a.id),
    ["ProfileNotJson", "NotAProfile", "ProfileSchemaUnknown", "ProfileMalformed"].map(c => "pf_" + c));
  const mute = keys.filter(k => (ui.match(new RegExp("\\b" + k + ": \"", "g")) || []).length !== 2);
  ok("NV-02", "each section, area and refusal is said in both languages", mute.length ? mute.join(", ") : null);
  ok("NV-03", "the menu and the bar mark the one section and the one area that are open",
     (viewMenu("plane", t).match(/aria-current/g) || []).length !== 1 || !/data-section="plane" aria-current="page"/.test(viewMenu("plane", t)) ? "the menu"
       : (viewAreas("plane", t).match(/aria-current/g) || []).length !== 1 || !/data-area="work" aria-current/.test(viewAreas("plane", t)) ? "the bar" : null);

  const storage = (full) => { const m = new Map(); return { m, getItem: k => (m.has(k) ? m.get(k) : null), removeItem: k => m.delete(k),
    setItem: (k, v) => { if (full && full()) throw new Error("quota"); m.set(k, v); } }; };
  const TK = "glyph.templates.user.v1", mine = { velho: { gloss: "g", params: [], body: "[nt'x']" } };
  const S = storage(); S.setItem(TK, JSON.stringify(mine));
  const P = profilesIn(S);
  ok("PF-01", "what was kept before profiles is the first profile's, under the keys it had",
     P.all().length !== 1 || P.active() !== "local" || keyOf("local", TK) !== TK || JSON.stringify(P.data("local").templates) !== JSON.stringify(mine) ? JSON.stringify(P.all()) : null);
  const file = pack("Local", P.data("local"), "x", "now"), got = unpack(file), made = P.add(got.name, got.data);
  ok("PF-02", "a profile goes out and comes in whole, as a new one that writes over nothing",
     made.name !== "Local 2" || JSON.stringify(P.data(made.id)) !== JSON.stringify(P.data("local")) || P.active() !== "local" ? JSON.stringify(made) : null);
  P.use(made.id);
  ok("PF-03", "the profile in use is not removed, and one that is removed leaves no key",
     P.remove(made.id) ? "the one in use went" : (P.use("local"), !P.remove(made.id)) ? "it stayed"
       : [...S.m.keys()].some(k => k.endsWith("@" + made.id)) ? "a key stayed" : null);
  let full = false; const Q = storage(() => full), R = profilesIn(Q); full = true;
  ok("PF-04", "a profile the storage cannot keep whole is not kept", R.add("n", { templates: mine }) !== null || R.all().length !== 1 ? "half kept" : null);
  const whole = d => JSON.stringify({ type: "GlyphProfile", schema: 1, name: "n", data: d });
  const slot = id => ({ id: "m", label: "m", phases: [{ id: "f", label: "f", slots: [{ id: id, tag: "ins", q: "q" }] }] });
  const REFUSED = [["{", "ProfileNotJson"], ["{}", "NotAProfile"], [JSON.stringify({ type: "GlyphProfile", schema: 9, name: "n", data: {} }), "ProfileSchemaUnknown"],
    [whole([]), "ProfileMalformed"], [whole({ templates: { a: { body: 1 } } }), "ProfileMalformed"], [whole({ templates: { 'a"><img': { body: "" } } }), "ProfileMalformed"],
    [whole({ moulds: [slot('x" onfocus="alert(1)')] }), "ProfileMalformed"], [whole({ packages: { a: {} } }), "ProfileMalformed"],
    [whole({ moulds: [null] }), "ProfileMalformed"]];
  const said = REFUSED.map(([f, code]) => { try { unpack(f); return code + " read"; } catch (e) { return e.code === code ? null : code + " said " + (e.code || e.message); } }).filter(Boolean);
  const extra = unpack(whole({ moulds: [{ ...slot("x"), evil: 1 }], other: 1 }));
  ok("PF-05", "a file that is no profile, of an unknown schema or malformed is refused by name, and a field a profile does not have is left out",
     said.length ? said.join("; ") : extra.data.other || extra.data.moulds[0].evil ? "an unknown field came in" : null);
  ok("PF-06", "a name is written as text",
     /<b>/.test(viewProfiles([{ id: "p1", name: "<b>", active: false, data: {} }], {}, t)) || /<b>/.test(viewPackages({ a: { src: "<b>" } }, {}, t)) ? "a tag came through" : null);

  const src = "[section'dish'[block'a'[ask'why']]];r-[nt[ph-x`what`]]", xml = G.toXML(src), from = x => G.fromXML(x);
  const inn = sourceOf("a.xml", xml, from), off = sourceOf("a.xml", "<html/>", from), raw = sourceOf("a.pgml", "\uFEFF" + src, from);
  ok("PG-01", "a package comes in as XML or as source and goes out as the same XML, and what the engine refuses is not kept",
     inn.refused || G.toXML(inn.src) !== xml ? "the XML does not come back" : raw.src !== src ? "the source moved"
       : !off.refused || off.src !== undefined ? "a page of HTML was kept" : !sourceOf("a.xml", " ", from).refused ? "an empty file was kept" : null);
  const holes = () => [{ name: "x", ask: "what" }];
  const called = G.toXML("[--dish'v']", { templates: asTemplates({ dish: { src: withPositions(src, { a: { x: 1, y: 1 } }) } }, holes) });
  ok("PG-02", "the engine expands a package where its name is called, and the call fills its hole",
     !/<template name="dish" expanded="true">/.test(called) || !/<user-input slot="x">v</.test(called) || /positions/.test(called) ? called : null);
  ok("PG-03", "a package is named by its file, and never takes a name in use",
     nameOf("C:\\x\\Receita do Pão.xml") !== "receita-do-pao" || nameOf("—.xml") !== "package" || freeName("a", ["a", "a-2"]) !== "a-3" ? nameOf("C:\\x\\Receita do Pão.xml") : null);
  return D.length;
}
const rSH = runShellChecks();

/* ------------------------------------------------------------------ *
 * edit -- editing by the links (EMS-003 ORD-0005)
 *
 * Each operation is one edit of the tree, the way back writes the source,
 * and the engine reads it again: an edit holds only when the tree read back
 * is the edited tree. The undo that gives the source back byte for byte is
 * the page's, and is measured in the browser at the Order's close.
 * ------------------------------------------------------------------ */
function runEditChecks() {
  console.log("\n--- edit -- the plane edits the tree ---");
  const D = [];
  const ok = (id, name, why) => {
    if (why) { console.log("  \u2717 " + id + ": " + name); console.log("      " + why); failures.push(id); }
    else { console.log("  \u2713 " + id + ": " + name); D.push(id); }
  };
  const opts = { templates: TPL.templates, rules: RULESTORE,
                 expansions: require("../.guidelines/.sources/expansions.json") };
  const E = { toAST: G.toAST, fromAST: G.fromAST, opts: opts };
  const fixes = e => e.diagnostics.filter(d => d.severity === "fix").map(d => d.code).sort().join(",");

  /* each operation, the source a hand would write for the edited tree */
  const CASES = [
    ["connect nest", "[rwk][ctx]", "connect", { from: "n1", to: "n2", type: "nest" }, "[rwk[ctx]]"],
    ["connect chain", "[ins][rwk]", "connect", { from: "n1", to: "n2", type: "chain" }, "[ins-rwk]"],
    ["connect item", "[rwk][fmt]", "connect", { from: "n1", to: "n2", type: "item" }, "[rwk],[fmt]"],
    ["connect sequence", "[rwk[ctx]][fmt]", "connect", { from: "n2", to: "n3", type: "sequence" }, "[rwk[ctx][fmt]]"],
    ["connect reference", "[sum'x'[ctx]][ref'y']", "connect", { from: "n5", to: "n1", type: "reference" }, "[sum'x'[ctx]][ref'x']"],
    ["connect result", "[rwk[ctx]]'r'", "connect", { from: "n1", to: "n3", type: "result" }, "[rwk[ctx]'r']"],
    ["connect call", "[--t=[ctx]][--u]", "connect", { from: "n3", to: "n1", type: "call" }, "[--t=[ctx]][--t]"],
    ["retype", "[rwk[ctx]]", "retype", { connector: 0, type: "item" }, "[rwk],[ctx]"],
    ["move an end", "[rwk[ctx][fmt]]", "move", { connector: 0, node: "n3" }, "[rwk[fmt]][ctx]"],
    ["cut", "[rwk[ctx]]", "cut", { connector: 0 }, "[rwk][ctx]"],
    ["place", "[rwk]", "place", { canonical: "ctx", parent: "n1" }, "[rwk[ctx]]"],
    ["remove", "[rwk][fmt]", "remove", { node: "n2" }, "[rwk]"],
    ["remove, lifting", "[rwk[ctx]]", "remove", { node: "n1", how: "lift" }, "[ctx]"],
    ["reorder", "[rwk][fmt]", "reorder", { node: "n2", by: -1 }, "[fmt][rwk]"],
    ["operand", "[rwk]", "operand", { node: "n1", text: "the draft" }, "[rwk'the draft']"],
    ["wrap", "[rwk][fmt]", "wrap", { nodes: ["n1", "n2"], kind: "block", name: "core" }, "[block'core'[rwk][fmt]]"]
  ];
  const off = [];
  CASES.forEach(([name, src, op, args, want]) => {
    const e = G.toAST(src, opts), r = editApply(e, op, args, E);
    if (r.refused) { off.push(name + ": refused " + r.refused); return; }
    if (r.src !== want) { off.push(name + ": wrote " + JSON.stringify(r.src)); return; }
    if (fixes(r.env) !== fixes(G.toAST(G.fromAST(e, opts).src, opts))) off.push(name + ": a new fix, " + fixes(r.env));
  });
  const ops = new Set(CASES.map(c => c[2]));
  ok("ED-01", "each operation writes the source a hand would write, read back as the edited tree with no new fix — " + CASES.length + " cases",
     off.length ? off.join("; ") : OPERATIONS.some(o => !ops.has(o)) ? "no case for " + OPERATIONS.filter(o => !ops.has(o)).join(", ") : null);

  /* what the tree cannot hold is refused by name, and nothing moves */
  const REFUSED = [
    ["EditCycle", "[rwk[ctx]]", "connect", { from: "n2", to: "n1", type: "nest" }],
    ["EditChainHolds", "[ins][rwk[ctx]]", "connect", { from: "n1", to: "n2", type: "chain" }],
    ["EditInsideExpansion", "[--t=[ctx]][--t]", "operand", { node: "n4", text: "x" }],
    ["EditNoBinding", "[rwk'x'][fmt]", "connect", { from: "n2", to: "n3", type: "reference" }],
    ["EditNoNest", "[rwk]'r'", "connect", { from: "n1", to: "n2", type: "result" }],
    ["EditHoldsOthers", "[rwk[ctx]]", "remove", { node: "n1" }],
    ["EditWrapApart", "[rwk][fmt][ctx]", "wrap", { nodes: ["n1", "n3"], kind: "block", name: "b" }],
    ["EditWrapNeedsName", "[rwk]", "wrap", { nodes: ["n1"], kind: "section", name: "" }],
    ["EditReferenceIsText", "[sum'x'[ctx]][ref'x']", "cut", { connector: 2 }],
    ["EditCallIsName", "[--t=[ctx]][--t]", "cut", { connector: 3 }],
    ["EditUnknownCommand", "[rwk]", "place", { canonical: "zzzz", parent: null, known: ["RWK", "CTX"] }],
    ["EditNotHeld", "[rwk]", "operand", { node: "n1", text: "a'b`c" }]
  ];
  const wrong = [];
  REFUSED.forEach(([code, src, op, args]) => {
    const e = G.toAST(src, opts), before = JSON.stringify(e), r = editApply(e, op, args, E);
    if (r.refused !== code) wrong.push(code + " answered " + (r.refused || JSON.stringify(r.src)));
    else if (JSON.stringify(e) !== before) wrong.push(code + " changed the envelope it was given");
  });
  ok("ED-02", "an edit the tree cannot hold is refused by its name, and the envelope stays as it was — " + REFUSED.length + " refusals",
     wrong.length ? wrong.join("; ") : null);

  /* every link cut and connected again by its type gives the source back */
  const DECLARED = [].concat(POSITIVE, INCOMPLETE, INVALID, REGRESSION, LONG,
                             TEMPLATES, CONSTRAINTS, RULE_CASES, ORACLE_COVERAGE)
    .filter(c => c && c.id && typeof c.src === "string");
  let tried = 0, refusedCut = 0;
  const whyCut = {};
  const broken = [];
  DECLARED.forEach(c => {
    let e;
    try { e = G.toAST(c.src, c.opts ? { ...opts, ...c.opts } : opts); } catch (err) { return; }
    if (e.truncatedNodes) return;
    const O = { ...E, opts: c.opts ? { ...opts, ...c.opts } : opts };
    const base = G.fromAST(e, O.opts).src;
    graphOf(e).connectors.forEach((cn, i) => {
      if (["nest", "chain", "item", "sequence", "result"].indexOf(cn.type) === -1) return;
      const ix = editIndex(e), it = ix[cn.to];
      const at = it && it.list.indexOf(it.node);
      const cut = editApply(keyed(JSON.parse(JSON.stringify(e))), "cut", { connector: i }, O);
      if (cut.refused) { refusedCut++; whyCut[cut.refused] = (whyCut[cut.refused] || 0) + 1; return; }
      tried++;
      const k = cut.edited;
      const back = editApply(cut.env, "connect", { from: idOf(k, cn.from), to: idOf(k, cn.to), type: cn.type, at: at,
                                                   bare: cn.type === "chain" ? !!it.node.chainElement : undefined }, O);
      if (back.refused || back.src !== base) broken.push(c.id + "/" + cn.type + (back.refused ? ":" + back.refused : ""));
    });
  });
  ok("ED-03", "every link of the declared sources, cut and connected again by its type, gives the source back byte for byte — " +
              tried + " links" + (refusedCut ? ", " + refusedCut + " refused at the cut by name (" + Object.keys(whyCut).sort().map(k => k + " " + whyCut[k]).join(", ") + ")" : ""),
     broken.length ? broken.length + " do not, the first " + broken.slice(0, 6).join(", ") : null);

  /* the types a link's ends admit, each held, each naming its operator */
  const offer = admits(G.toAST("[rwk[ctx]]", opts), 0, E);
  ok("ED-04", "a link offers the types its two ends admit, each one held, and the plane names the operator each writes",
     offer.indexOf("nest") === -1 ? "the link's own type is not offered"
       : offer.some(t => !WRITES[t]) ? "a type with no operator named"
       : Object.keys(WRITES).length !== CONNECTORS.length ? "the operators do not name all seven" : null);

  return D.length;
}
const rED = runEditChecks();

/* ------------------------------------------------------------------ *
 * schema -- what an Order declares, and the gate (EMS-002 ORD-0036)
 *
 * The engine writes into <schema> what the content declares, read off the
 * content, so its own output always passes the gate. The gate is for an XML
 * from outside: fromXML refuses a schema and a content that disagree, by
 * name, and npm run check runs it over every bundle under .orders.
 * ------------------------------------------------------------------ */
function runGateChecks() {
  console.log("\n--- schema -- what an Order declares, and the gate ---");
  const D = [];
  const ok = (id, name, why) => {
    if (why) { console.log("  \u2717 " + id + ": " + name); console.log("      " + why); failures.push(id); }
    else { console.log("  \u2713 " + id + ": " + name); D.push(id); }
  };
  const opts = { templates: TPL.templates, rules: RULESTORE,
                 expansions: require("../.guidelines/.sources/expansions.json") };
  const DECLARED = [].concat(POSITIVE, INCOMPLETE, INVALID, REGRESSION, LONG,
                             TEMPLATES, CONSTRAINTS, RULE_CASES, ORACLE_COVERAGE)
    .filter(c => c && c.id && typeof c.src === "string");
  let declaring = 0;
  const failing = [];
  DECLARED.forEach(c => {
    let x;
    try { x = G.toXML(c.src, c.opts ? { ...opts, ...c.opts } : opts); } catch (e) { return; }
    if (!/<glyph-package[\s>]/.test(x)) return;
    if (/<declares\s/.test(x)) declaring++;
    if (G.checkSchema(x).length) failing.push(c.id);
  });
  ok("GT-01", "the engine's own XML passes its gate for every declared source — " + declaring + " declare something",
     failing.length ? "the gate refuses " + failing.join(", ") : null);

  const src = "[SECTION'a'[rwk]][--t=[ctx]][var`get_data`[get-find`~/d.json`]]";
  const xml = G.toXML(src, opts);
  const codes = x => G.fromXML(x, opts).diag.map(d => d.code);
  const dropped = xml.replace(/\n\s*<declares kind="section" name="a"\/>/, "");
  const added = xml.replace("<schema>", '<schema>\n    <declares kind="part" name="ghost"/>');
  ok("GT-02", "a schema that leaves a declaration out is refused by name in fromXML",
     dropped === xml ? "the case did not drop a line" : codes(dropped).includes("SchemaUndeclared") ? null : "answered " + codes(dropped).join(","));
  ok("GT-03", "a schema that declares what the content lacks is refused by name in fromXML",
     codes(added).includes("SchemaDeclaresAbsent") ? null : "answered " + codes(added).join(","));

  const before = xml.replace(/<schema>[\s\S]*?<\/schema>/, "<schema/>");
  const read = G.fromXML(before, opts);
  ok("GT-04", "a schema left empty over content that declares is an act emitted before the gate, noted and read as emitted",
     !read.diag.some(d => d.code === "SchemaBeforeGate" && d.sev === "note") ? "no note: " + read.diag.map(d => d.code).join(",")
       : read.src !== G.fromXML(xml, opts).src ? "read as another source" : null);
  ok("GT-05", "a package with no schema is refused by name",
     codes(xml.replace(/\s*<schema>[\s\S]*?<\/schema>/, "")).includes("SchemaMissing") ? null : "no SchemaMissing");

  const verdicts = CHECK_MOD.gateVerdicts(G.checkSchema);
  const vals = Object.values(verdicts);
  ok("GT-06", "every bundle under .orders has the gate's verdict, and none is refused — " + vals.length + " bundles, " +
              vals.filter(v => /^emitted before/.test(v)).length + " emitted before the gate",
     !vals.length ? "no bundle found" : vals.some(v => /^fix /.test(v)) ? "refused: " + Object.keys(verdicts).filter(k => /^fix /.test(verdicts[k])).join(", ") : null);

  return D.length;
}
const rGT = runGateChecks();

/* ------------------------------------------------------------------ *
 * EMS.json -- the configuration a series carries (EMS-002 ORD-0038)
 *
 * Checked against the hand-authored ems-schema.json where it enters, and
 * carried whole beside the schema of every package the series bundles.
 * ------------------------------------------------------------------ */
function runEmsChecks() {
  console.log("\n--- EMS.json -- the configuration of a series ---");
  const D = [];
  const ok = (id, name, why) => {
    if (why) { console.log("  \u2717 " + id + ": " + name); console.log("      " + why); failures.push(id); }
    else { console.log("  \u2713 " + id + ": " + name); D.push(id); }
  };
  const fsx = require("fs"), px = require("path"), cp = require("child_process");
  const ROOT = px.resolve(__dirname, "..");
  const V = CHECK_MOD.validateEms;

  const drafts = ["EMS-001", "EMS-002", "EMS-003", "EMS-004"].map(id =>
    [id, JSON.parse(fsx.readFileSync(px.join(ROOT, ".guidelines", ".orders", id, "EMS.json"), "utf8"))]);
  const off = drafts.filter(([id, c]) => V(c).length || c.id !== id);
  ok("EJ-01", "the EMS.json drafted for each of the four series conforms to ems-schema.json",
     off.length ? off.map(([id, c]) => id + ": " + V(c).join("; ")).join(" | ") : null);

  const base = drafts[2][1];
  const without = Object.assign({}, base); delete without.engine;
  const stateless = Object.assign({}, base); delete stateless.state;
  const breaches = [
    ["missing required key `engine`", without],
    ["missing required key `state`", stateless],
    ["undeclared key `colour`", Object.assign({}, base, { colour: "cyan" })],
    ["EMS.json.pins: object, declared array", Object.assign({}, base, { pins: {} })],
    ["is not of the declared form", Object.assign({}, base, { id: "EMS-3" })],
    ["kind \"chapter\" is not declared", Object.assign({}, base, { xsd: [{ kind: "chapter", name: "x" }] })],
    ["the reads are derived", Object.assign({}, base, { traffic: { "ORD-0001": { reads: [], writes: [] } } })]
  ];
  const missed = breaches.filter(([want, c]) => !V(c).some(e => e.indexOf(want) !== -1)).map(([want]) => want);
  ok("EJ-02", "a configuration that breaks the schema is refused by name — " + breaches.length + " breaches",
     missed.length ? "not refused: " + missed.join("; ") : null);

  const tmp = px.join(ROOT, ".ord-gate-ems"), series = px.join(tmp, "EMS-099");
  try {
    fsx.rmSync(tmp, { recursive: true, force: true });
    fsx.mkdirSync(series, { recursive: true });
    const srcFile = px.join(tmp, "fonte.pgml");
    fsx.writeFileSync(srcFile, "[block'ORD-0001-probe'[tgt'a probe']]", "utf8");
    const run = args => cp.spawnSync(process.execPath, [px.join(ROOT, "scripts", "glyph-cli.js")].concat(args), { encoding: "utf8" });
    const cfg = Object.assign({}, base, { id: "EMS-099", title: "a probe", engine: G.VERSION });
    const text = JSON.stringify(cfg, null, 2) + "\n";
    fsx.writeFileSync(px.join(series, "EMS.json"), text);
    run(["--file", srcFile, "--bundle", "--out", series]);
    const xml = fsx.readFileSync(px.join(series, "ORD-0001", "ORD-0001.xml"), "utf8");
    const man = JSON.parse(fsx.readFileSync(px.join(series, "ORD-0001", "ORD-0001.manifest.json"), "utf8"));
    const m = /\n  <\/schema>\n  <configuration of="EMS-099" digest="([0-9a-f]+)" engine="([^"]+)">([^<]*)<\/configuration>\n/.exec(xml);
    const carried = m && m[3].replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
    ok("EJ-03", "a series bundle carries its EMS.json whole beside the schema, with the digest the manifest names",
       !m ? "no configuration after the schema" : carried !== text.trim() ? "not carried whole"
         : m[1] !== G.ck(text.trim()) || !man.configuration || man.configuration.digest !== m[1] ? "the digest does not hold" : null);
    const bare = xml.replace(/\n  <configuration[\s\S]*?<\/configuration>/, "");
    const said = x => JSON.stringify(G.fromXML(x).diag.map(d => d.code));
    ok("EJ-04", "fromXML reads a package that carries a configuration back to the same source, saying nothing more, and the gate agrees",
       G.fromXML(xml).src !== G.fromXML(bare).src ? "the configuration was read as content"
         : said(xml) !== said(bare) ? "the way back said more: " + said(xml)
         : G.checkSchema(xml).length ? "the gate refuses it: " + G.checkSchema(xml).map(d => d.code).join(",") : null);

    fsx.writeFileSync(px.join(series, "EMS.json"), JSON.stringify(Object.assign({}, cfg, { engine: "0.0.0.01" }), null, 2));
    const old = run(["--file", srcFile, "--bundle", "--out", series]);
    fsx.writeFileSync(px.join(series, "EMS.json"), JSON.stringify(Object.assign({}, cfg, { pins: {} }), null, 2));
    const broken = run(["--file", srcFile, "--bundle", "--out", series]);
    const written = fsx.readdirSync(series).filter(f => /^ORD-/.test(f));
    ok("EJ-05", "an engine other than the named one, and a configuration that breaks the schema, are refused with nothing written",
       old.status === 0 || !/bundles with engine 0\.0\.0\.01/.test(old.stderr) ? "the engine was not refused: " + old.stderr
         : broken.status === 0 || !/pins: object, declared array/.test(broken.stderr) ? "the breach was not refused: " + broken.stderr
         : written.length !== 1 ? "something was written: " + written.join(",") : null);

    fsx.rmSync(px.join(series, "EMS.json"));
    run(["--file", srcFile, "--bundle", "--out", series]);
    const plain = fsx.readFileSync(px.join(series, "ORD-0002", "ORD-0002.xml"), "utf8");
    ok("EJ-06", "a series with no EMS.json bundles as before, with no configuration",
       /<configuration/.test(plain) ? "a configuration appeared" : null);
  } finally {
    fsx.rmSync(tmp, { recursive: true, force: true });
  }
  return D.length;
}
const rEJ = runEmsChecks();


/* ------------------------------------------------------------------ *
 * suggest -- aponta, ou cala
 *
 * Medido contra as ONZE palavras que o Autor da Ordem escreveu de verdade:
 * a versao por distancia de edicao acertava UMA, com oito palpites errados.
 * O pior era RULE -> TRUE, distancia ortografica sem nenhuma semantica.
 *
 * Um palpite errado aqui nao e ruido. O motor encontra o Autor da Ordem
 * ENQUANTO a intencao se forma, entao a sugestao errada puxa a intencao para
 * o lado errado enquanto ela ainda e maleavel.
 * ------------------------------------------------------------------ */
function runSuggestChecks() {
  console.log("\n--- suggest -- aponta, ou cala ---");
  const D = [];
  const ok = (id, name, why) => {
    if (why) { console.log("  \u2717 " + id + ": " + name); console.log("      " + why); failures.push(id); }
    else { console.log("  \u2713 " + id + ": " + name); D.push(id); }
  };
  const of = w => { const s = G.suggest(w); return s ? s.name : null; };

  /* a abreviacao real: ITR e Iterate encurtado, e ITER e o comeco da glosa */
  ok("SG-01", "uma abreviacao da glosa e reconhecida",
     of("ITER") === "ITR" ? null : "ITER sugeriu " + JSON.stringify(of("ITER")));

  /* e aqui a versao antiga dizia SPEC, quando o Autor da Ordem queria SECTION */
  ok("SG-02", "e aponta para o que o autor queria dizer",
     of("SEC") === "SECTION" ? null : "SEC sugeriu " + JSON.stringify(of("SEC")));

  /* o defeito que fechou: nada em `rule` significa `true`, os dois so se parecem */
  const guessed = ["RULE", "SCOPE", "DOC", "DESC", "CMD", "SYNTAX", "RESULT"]
    .filter(w => of(w) !== null);
  ok("SG-03", "uma palavra que nao existe nao ganha vizinho ortografico",
     guessed.length ? "ainda palpita em: " + guessed.map(w => w + " -> " + of(w)).join(", ") : null);

  /* ambiguo e pior que silencio: duas respostas nao apontam para lugar nenhum */
  ok("SG-04", "um prefixo ambiguo cala em vez de escolher",
     of("C") === null && of("RE") === null ? null
       : "escolheu entre candidatos: C -> " + of("C") + ", RE -> " + of("RE"));

  return D.length;
}
const rSG = runSuggestChecks();


/* ------------------------------------------------------------------ *
 * aspas -- as duas formas obedecem a mesma regra
 *
 * `;` encerrava um literal de crase e nao encerrava um de apostrofo, entao
 * as duas aspas tinham gramaticas diferentes -- e a crase existe justamente
 * para se poder escrever apostrofo dentro, e vice-versa.
 *
 * A regra do Regente: "jamais algo estrutural pode causar problema na
 * escrita de literais". Lista de topicos usa `;` ao fim de cada ponto por
 * convencao, e o Autor da Ordem nao pode perder isso para um separador.
 * ------------------------------------------------------------------ */
function runQuoteChecks() {
  console.log("\n--- aspas -- uma regra so ---");
  const D = [];
  const ok = (id, name, why) => {
    if (why) { console.log("  \u2717 " + id + ": " + name); console.log("      " + why); failures.push(id); }
    else { console.log("  \u2713 " + id + ": " + name); D.push(id); }
  };
  const opts = { templates: TPL.templates, rules: RULESTORE,
                 expansions: require("../.guidelines/.sources/expansions.json") };
  const clean = src => G.parse(src, opts).gaps.filter(g => g.sev === "fix").length === 0;
  const text = src => (G.toXML(src, opts).match(/<user-input>([^<]*)</) || [])[1];

  ok("QT-01", "`;` dentro de um literal de crase e conteudo",
     clean("[nt`a ; b`]") ? null
       : "ainda recusa: " + G.parse("[nt`a ; b`]", opts).gaps.map(g => g.code).join(","));

  ok("QT-02", "e as duas aspas dao o mesmo texto",
     text("[nt`a ; b`]") === text("[nt'a ; b']") ? null
       : "crase deu " + JSON.stringify(text("[nt`a ; b`]")) +
         ", apostrofo deu " + JSON.stringify(text("[nt'a ; b']")));

  /* a outra metade: fora do literal ele continua sendo o separador */
  ok("QT-03", "`;` fora de um literal ainda separa blocos",
     (G.toXML("[nt`a`];[nt`b`]", opts).match(/<block/g) || []).length === 2 ? null
       : "o separador parou de separar");

  return D.length;
}
const rQT = runQuoteChecks();


/* ------------------------------------------------------------------ *
 * parametro de template -- so literal conta, e o resto tem de recusar
 *
 * Ate 2026-09-05 um nao-literal na lista de argumentos escorregava para
 * `extra` em silencio, reaparecia como irmao orfao depois da expansao, e
 * empurrava todo literal seguinte uma casa a esquerda.
 *
 * Medido na fonte do Regente, [--reinforce[ctx]`interprete`]: o `interprete`,
 * escrito como SEGUNDO argumento, era ligado ao PRIMEIRO buraco (`rule`), e o
 * motor entao reclamava que faltava o `why` -- descrevendo a coisa errada
 * enquanto escondia a que aconteceu.
 * ------------------------------------------------------------------ */
function runTemplateParamChecks() {
  console.log("\n--- parametro de template ---");
  const D = [];
  const ok = (id, name, why) => {
    if (why) { console.log("  \u2717 " + id + ": " + name); console.log("      " + why); failures.push(id); }
    else { console.log("  \u2713 " + id + ": " + name); D.push(id); }
  };
  const opts = { templates: TPL.templates, rules: RULESTORE,
                 expansions: require("../.guidelines/.sources/expansions.json") };
  const codes = src => G.parse(src, opts).gaps.map(g => g.code);
  const msg = src => (G.parse(src, opts).gaps.find(g => g.code === "TemplateParamNotLiteral") || {}).plain
                     || (G.parse(src, opts).gaps.find(g => g.code === "TemplateParamNotLiteral") || {}).msg || "";

  const slid = "[--reinforce[ctx],`interprete`]";
  ok("TP-01", "um nao-literal entre os argumentos e recusado",
     codes(slid).indexOf("TemplateParamNotLiteral") !== -1 ? null
       : "escorregou em silencio: " + codes(slid).join(","));

  /* a mensagem tem de dizer QUAL posicao -- e a unica coisa que o autor
     precisa saber para consertar */
  ok("TP-02", "e a recusa nomeia a posicao",
     /1\u00ba|argument 1/.test(String(msg(slid))) ? null
       : "nao diz a posicao: " + JSON.stringify(String(msg(slid)).slice(0, 120)));

  /* conteudo escrito DEPOIS de todos os argumentos e perda documentada, nao
     deslize: nada foi empurrado, entao nada e recusado */
  const after = "[--reinforce`a`,`b`[gen`x`]]";
  ok("TP-03", "conteudo depois dos argumentos nao vira recusa",
     codes(after).indexOf("TemplateParamNotLiteral") === -1 ? null
       : "recusou conteudo em excesso, que e perda documentada e nao deslize");

  /* e o caso certo continua ligando os dois buracos */
  const good = "[--reinforce`a`,`b`]";
  const x = G.toXML(good, opts);
  ok("TP-04", "dois literais ainda preenchem os dois buracos",
     /slot="rule">a</.test(x) && /slot="why">b</.test(x) ? null
       : "a ligacao posicional quebrou: " + JSON.stringify(x.slice(0, 200)));

  return D.length;
}
const rTP = runTemplateParamChecks();


/* ------------------------------------------------------------------ *
 * imperativo -- um primitivo que recebeu operando
 *
 * GLOSSARY 0 declara dois eixos independentes, e o segundo -- primitivo
 * (stands alone) contra operador (needs an operand) -- nunca virou tabela.
 * Sem ele, [bold[ctx[var]]] saia com ZERO diagnosticos e nenhuma marca: um
 * comando declarado a nao receber nada aceitava um filho em silencio.
 *
 * O eixo e DERIVADO, nao transcrito: e primitivo o atomo de que nenhuma
 * tabela de valencia cobra operando. A prosa da GLOSSARY 2 nao serve de
 * fonte -- 15 dos 38 comandos que ela lista como "stand on their own"
 * exigem operando pelo FRAMES, e REQ esta nas duas secoes ao mesmo tempo.
 * ------------------------------------------------------------------ */
function runImperativeChecks() {
  console.log("\n--- imperativo ---");
  const D = [];
  const ok = (id, name, why) => {
    if (why) { console.log("  \u2717 " + id + ": " + name); console.log("      " + why); failures.push(id); }
    else { console.log("  \u2713 " + id + ": " + name); D.push(id); }
  };
  const opts = { templates: TPL.templates, rules: RULESTORE,
                 expansions: require("../.guidelines/.sources/expansions.json") };
  const marked = src => G.toXML(src, opts).indexOf('imperative="true"') !== -1;

  ok("IM-01", "um primitivo que recebe comando e imperativo",
     marked("[bold[ctx[var]]]") ? null : "[bold[ctx]] nao foi marcado");

  ok("IM-02", "um primitivo sozinho nao e",
     !marked("[bold]") ? null : "[bold] sozinho foi marcado, e ele e so uma marca");

  /* e a CONTENCAO que faz, nao a vizinhanca: [bold][ctx] sao dois irmaos */
  ok("IM-03", "dois irmaos lado a lado nao sao imperativo",
     !marked("[bold][ctx`x`]") ? null
       : "vizinhanca foi lida como contencao");

  /* so primitivo. um operador que recebe operando esta fazendo o seu trabalho */
  ok("IM-04", "um operador com operando nao e imperativo",
     !marked("[crit[ctx`x`]]") ? null
       : "[crit] exige operando pelo FRAMES e mesmo assim foi marcado");

  /* o eixo derivado tem de bater com os cinco que o comentario do FRAMES
     nomeia -- foi a unica lista que o codigo ja carregava */
  const five = ["WHR", "HGH", "LOW", "BOLD", "LIGHT"];
  const wrong = five.filter(c => !G.standsAlone(c, opts));
  ok("IM-05", "os cinco primitivos que o codigo ja nomeava continuam primitivos",
     wrong.length ? "deixaram de ser: " + wrong.join(", ") : null);

  /* o alarme de inferencia profunda (decidido em 2026-09-27): um composto de
     profundidade 5 ou mais sem operando pergunta pelo sujeito onde nada
     pergunta; onde um frame pergunta, a pergunta e a dele */
  const bare = G.parse("[fbk]", opts), bareXml = G.toXML("[fbk]", opts);
  ok("DI-01", "um composto profundo sem operando, onde nada pergunta, pergunta pelo sujeito",
     !bare.gaps.some(g => g.code === "DeepInference" && g.sev === "ask") ? "[fbk] nu nao perguntou"
       : bareXml.indexOf("<needs>the subject</needs>") === -1 ? "sem <needs>: " + JSON.stringify(bareXml) : null);

  const quiet = ["[fbk'plan b']", "[fbk: x]", "[rev-fbk]", "[fbk[ctx]]"]
    .filter(s => G.parse(s, opts).gaps.some(g => g.code === "DeepInference") || G.toXML(s, opts).indexOf("the subject") !== -1);
  ok("DI-02", "com operando, com dois-pontos, como elo de cadeia ou com um comando dentro, nao pergunta",
     quiet.length ? "perguntou em " + quiet.join(", ") : null);

  const hyp = G.parse("[hyp]", opts).gaps;
  ok("DI-03", "onde um frame ja pergunta, a pergunta e a do frame, e o alarme nao repete",
     hyp.some(g => g.code === "UnfilledSlot") && !hyp.some(g => g.code === "DeepInference") ? null
       : "[hyp]: " + hyp.map(g => g.code).join(", "));

  ok("DI-04", "o alarme corre com a valencia",
     !G.parse("[fbk]", { ...opts, valency: false }).gaps.some(g => g.code === "DeepInference") ? null
       : "perguntou com valency:false");

  ok("DI-05", "a volta descarta o <needs> que o alarme escreveu",
     G.fromXML(bareXml, opts).src === "[fbk]" ? null : "voltou como " + JSON.stringify(G.fromXML(bareXml, opts).src));

  return D.length;
}
const rIM = runImperativeChecks();

/* ------------------------------------------------------------------ *
 * the mode words -- [off] and [on] never vanish
 *
 * The inclusion decided on 2026-10-25 (EMS-002 ORD-0024). Measured before it:
 * a stray [on] left the XML byte-identical to the source without it, an [off]
 * as the last characters left no trace, and the bare words off and on were
 * prose with no diagnostic while the other 142 known names asked.
 * ------------------------------------------------------------------ */
function runModeWordChecks() {
  console.log("\n--- the mode words ---");
  const D = [];
  const ok = (id, name, why) => {
    if (why) { console.log("  ✗ " + id + ": " + name); console.log("      " + why); failures.push(id); }
    else { console.log("  ✓ " + id + ": " + name); D.push(id); }
  };
  const opts = { templates: TPL.templates, rules: RULESTORE,
                 expansions: require("../.guidelines/.sources/expansions.json") };
  const codes = src => G.parse(src, opts).gaps.map(g => g.code);
  const count = (s, sub) => s.split(sub).length - 1;
  const back = src => { const x = G.toXML(src, opts); return [x, G.fromXML(x, opts).src]; };
  const same = src => { const [x, s] = back(src); return G.toXML(s, opts) === x; };
  const sameAst = src => { const env = G.toAST(src, opts); return G.toXML(G.fromAST(env, opts).src, opts) === G.toXML(src, opts); };

  const one = G.parse("[on]", opts), oneGap = one.gaps.filter(g => g.code === "UnmatchedOnMode");
  ok("MO-01", "a stray [on] is the command ON, with a note at its place",
     ((one.segments[0] || { children: [] }).children[0] || {}).canonical !== "ON" ? "no command ON in the tree"
       : G.toXML("[on]", opts).indexOf("<mode-on/>") === -1 ? "no <mode-on/> in the XML"
       : G.toHGML("[on]", opts).indexOf("[on[/on]") === -1 ? "no [on in the burn"
       : !(oneGap.length === 1 && oneGap[0].sev === "note" && oneGap[0].at && oneGap[0].at.s === 0 && oneGap[0].at.e === 4) ? "the note: " + JSON.stringify(oneGap)
       : null);

  const STRAY = ["[on]", "[on]x", "[ctx[on]]", "[ctx'x'][on]", "[on];", "r- [on]", "[off]a[on][on]b"];
  const lost = STRAY.filter(s => count(G.toXML(s, opts), "<mode-on/>") !== 1 || codes(s).filter(c => c === "UnmatchedOnMode").length !== 1);
  ok("MO-02", "every stray [on] reaches <mode-on/> with one note", lost.length ? "lost in " + lost.join(", ") : null);

  ok("MO-03", "the [on] that closes a region is not the command",
     G.toXML("[off]a[on]b", opts).indexOf("mode-on") === -1 && codes("[off]a[on]b").indexOf("UnmatchedOnMode") === -1 ? null
       : "the closing [on] became a command");

  const trips = ["[on]", "[on", "[modeon]", "[off]a[on][on]b"].filter(s => !same(s) || !sameAst(s));
  ok("MO-04", "a stray [on], [on and [modeon] come back to the same XML, both ways",
     trips.length ? "lost on the way back: " + trips.join(", ") : null);

  ok("MO-05", "a chain before a stray [on] does not dangle",
     codes("[ctx-[on]]").indexOf("DanglingChain") === -1 ? null : "[ctx-[on]] is a DanglingChain");

  const eof = ["[off]", "[ctx'x'][off]"].filter(s => codes(s).indexOf("UnclosedOffMode") === -1 || G.toXML(s, opts).indexOf("<off></off>") === -1);
  ok("MO-06", "an [off] at the end raises UnclosedOffMode and leaves its empty region",
     eof.length ? "silent in " + eof.join(", ") : null);

  const empty = ["[off]", "[off][on]", "[off] "].filter(s => !same(s));
  ok("MO-07", "an empty region comes back", empty.length ? "lost on the way back: " + empty.join(", ") : null);

  const loose = ["off", "on", "OFF", "[ctx off]"].filter(s => codes(s).indexOf("LooseCommandWord") === -1);
  ok("MO-08", "the bare words off and on ask like every known name", loose.length ? "silent: " + loose.join(", ") : null);

  const sw = ["[off", "[off;[ctx'a']", "[ctx'a'],[off"].filter(s => { const [x, b] = back(s); return /\[off\]/.test(b) || G.toXML(b, opts) !== x; });
  ok("MO-09", "the empty command OFF comes back as [modeoff], never as the switch",
     sw.length ? "came back as the switch: " + sw.join(", ") : null);

  const cmd = ["[on'x']", "[off'x']", "[ctx-on]"].filter(s => !/mode-o(n|ff)/.test(G.toXML(s, opts)) || !same(s));
  ok("MO-10", "the mode words with an operand or as a link keep their element both ways",
     cmd.length ? "lost: " + cmd.join(", ") : null);

  return D.length;
}
const rMO = runModeWordChecks();


/* ------------------------------------------------------------------ *
 * elo de cadeia -- o `-` que abre uma palavra, colado a um nome conhecido
 *
 * `[ctx'x'-crit]`, `[ctx -crit]`, `[ctx]-crit`, `a -crit`, `;-crit`,
 * `/eth/-crit`, `[/raw]-crit`, `-crit` e `--crit` faziam de `crit`, um nome
 * que o vocabulario conhece, um <off> sem diagnostico nenhum. Um comando
 * conhecido nunca some (decidido em 2026-10-25 e 2026-10-26), e a regra que o
 * acolhe e a cadeia que a gramatica ja escreve -- `{ "-" , chain_item }`
 * (glyph-grammar.ebnf), espaco entre tokens nao e no, e o elo pertence ao
 * escopo em que esta: o comando aberto, ou o bloco. O `-` abre uma palavra
 * quando antes dele so ha o comeco, uma ficha ou espaco; com espaco DEPOIS
 * dele, so depois de um comando, do operando ou de um `]` na mesma linha.
 * So um nome conhecido vira elo; a prosa fica prosa.
 * ------------------------------------------------------------------ */
function runChainLinkChecks() {
  console.log("\n--- elo de cadeia ---");
  const D = [];
  const ok = (id, name, why) => {
    if (why) { console.log("  ✗ " + id + ": " + name); console.log("      " + why); failures.push(id); }
    else { console.log("  ✓ " + id + ": " + name); D.push(id); }
  };
  const opts = { templates: TPL.templates, rules: RULESTORE,
                 expansions: require("../.guidelines/.sources/expansions.json") };
  const X = src => G.toXML(src, opts);
  const links = src => G.tokenize(src).filter(t => t.k === "extend").length;
  const quiet = src => G.parse(src, opts).gaps.length === 0;

  /* depois do operando: o literal e o operando dos dois, como em [crit-ctx'x'] */
  const c2 = X("[ctx'x'-crit]");
  const c2n = G.parse("[ctx'x'-crit]", opts).segments[0].children[0].children
    .filter(c => c.canonical === "CRIT")[0];
  ok("LK-01", "depois do operando, o `-` abre a cadeia no comando que o segura",
     !/<context>\s*<user-input>x<\/user-input>\s*<chain>\s*<criticise\/>\s*<\/chain>\s*<\/context>/.test(c2)
       ? "emitiu " + JSON.stringify(c2)
       : !c2n || c2n.origin !== "extend" || !c2n.chainElement ? "o no de CRIT nao e um elo"
       : !quiet("[ctx'x'-crit]") ? "levantou diagnostico"
       : X("[ctx-'x'-crit]") !== c2 ? "a forma da gramatica, [ctx-'x'-crit], emite outros bytes"
       : X("[sum'x'-ctx]").indexOf("<chain>\n        <context/>") === -1 ? "[sum'x'-ctx] ainda perde o ctx" : null);

  /* depois de um espaco: espaco entre tokens nao e no */
  const spaced = [["[ctx -crit]", "[ctx-crit]"], ["[ctx'x' -crit]", "[ctx'x'-crit]"],
                  ["[in-rwk -fmt]", "[in-rwk-fmt]"], ["[in-rwk, fmt -sum]", "[in-rwk,fmt-sum]"]]
    .filter(p => X(p[0]) !== X(p[1]));
  ok("LK-02", "um espaco antes do `-` nao muda o elo",
     spaced.length ? spaced.map(p => p[0] + " != " + p[1]).join(" | ") : null);

  /* depois de um `]`: o escopo para o qual o `]` devolve -- o comando de fora, ou o bloco */
  const x2 = X("[ctx]-crit"), nested = X("[in[ctx]-crit]");
  ok("LK-03", "depois de um `]`, o elo pertence ao escopo que o `]` devolve",
     !/<\/context>\n    <chain>\n      <criticise\/>\n    <\/chain>\n  <\/block>/.test(x2) ? "no bloco: " + JSON.stringify(x2)
       : !/<instruction>\s*<context>[\s\S]*<\/context>\s*<chain>\s*<criticise\/>\s*<\/chain>\s*<\/instruction>/.test(nested)
         ? "dentro de [in: " + JSON.stringify(nested)
       : X("[ctx'x'[/ctx]-crit") !== X("[ctx'x']-crit") ? "[/ctx] e ] devolvem escopos diferentes" : null);

  /* a prosa fica prosa: so um nome conhecido COLADO a um `-` que abre uma
     palavra e elo */
  const prose = ["[a -b]", "[ins`a`]->[ins`b`]", "x - y", "well-known", "[ins'well-known']",
                 "[ctx]-critx", "[ctx]-constructor", "[ctx]-zzz"]
    .filter(src => links(src) !== 0);
  ok("LK-04", "a prosa com hifen nao vira elo",
     prose.length ? "virou elo: " + prose.join(", ") : null);

  /* os 145 nomes das tabelas, e so eles: a sessao o parser aplica, nao o lexer */
  const names = [].concat(Object.keys(VOCAB.MODE), Object.keys(VOCAB.STRUCT), Object.keys(VOCAB.META),
                          Object.keys(VOCAB.ALIAS), Object.keys(VOCAB.INSTR), Object.keys(VOCAB.SESSION));
  const uniq = [...new Set(names.map(n => n.toLowerCase()))];
  const missed = uniq.filter(n => links("[ctx]-" + n) !== 1 || links("[ctx'x'-" + n + "]") !== 1 || links("[ctx -" + n + "]") !== 1);
  const offSession = G.parse("[ctx]-rd", { ...opts, session: false }).gaps.map(g => g.code);
  ok("LK-05", "cada um dos 145 nomes e elo nas tres posicoes",
     uniq.length !== 145 ? "as tabelas tem " + uniq.length + " nomes"
       : missed.length ? "nao viraram elo: " + missed.join(", ")
       : offSession.indexOf("UnknownCommand") === -1 ? "sem sessao, [ctx]-rd nao disse que rd nao existe: " + offSession.join(",") : null);

  /* a volta: a arvore e o documento devolvem a mesma fonte que relida da os mesmos bytes */
  const trips = ["[ctx'x'-crit]", "[ctx -crit]", "[ctx]-crit", "[in[ctx]-crit]", "[ctx'x']-crit,ex",
                 "[ctx'x'-crit,ex'y']", "[sum'x'-ctx]", "[ctx]-rd"]
    .filter(src => {
      const x = X(src);
      return X(G.fromXML(x, opts).src) !== x || X(G.fromAST(G.toAST(src, opts), opts).src) !== x;
    });
  ok("LK-06", "fromXML e fromAST devolvem o elo como elo",
     trips.length ? "a volta mudou: " + trips.join(", ") : null);

  /* a volta nao inventa: um <off> que comeca por `-` e um nome conhecido volta cercado */
  const old = '<glyph-package engine="' + G.VERSION + '">\n  <schema/>\n  <block once="true">\n    <context>\n' +
              '      <user-input>x</user-input>\n      <off>-crit</off>\n    </context>\n  </block>\n</glyph-package>';
  const back = G.fromXML(old, opts).src;
  ok("LK-07", "um <off> que comeca por um nome conhecido volta como prosa",
     X(back) !== old ? "voltou como " + JSON.stringify(back) + " e emitiu outro documento"
       : X(G.fromXML(X("[ctx][off]-crit[on]"), opts).src) !== X("[ctx][off]-crit[on]") ? "[off]-crit[on] voltou como elo" : null);

  /* depois de prosa: o `-` que abre uma palavra e elo do escopo em que esta,
     o comando aberto ou o bloco; o que nao abre palavra segue prosa */
  const ap = X("a -crit"), cf = X("[ctx foo -crit]");
  const glued = ["a-crit", "(-crit)", "x/-crit", "[ctx]-crit.", "[ctx'x'-critx]"].filter(src => links(src) !== 0);
  ok("LK-08", "depois de prosa, o `-` que abre uma palavra e elo do escopo em que esta",
     !/<block once="true">\s*<off>a<\/off>\s*<chain>\s*<criticise\/>\s*<\/chain>\s*<\/block>/.test(ap) ? "no bloco: " + JSON.stringify(ap)
       : !/<context>\s*<off>foo<\/off>\s*<chain>\s*<criticise\/>\s*<\/chain>\s*<\/context>/.test(cf) ? "dentro de [ctx: " + JSON.stringify(cf)
       : !quiet("a -crit") || !quiet("[ctx foo -crit]") ? "levantou diagnostico"
       : X("a\n-crit") !== ap ? "uma quebra de linha antes do `-` muda o elo"
       : glued.length ? "virou elo sem abrir palavra: " + glued.join(", ") : null);

  /* depois de qualquer ficha: `;` abre o bloco seguinte, `,` e um humor ficam
     no escopo, um cercado fechado devolve o escopo, e o comeco e o bloco */
  const atBlock = ["[ctx];-crit", "-crit", "/eth/-crit", "[raw]x[/raw]-crit", "[off]x[on]-crit",
                   "[logic]a = 1[/logic]-crit", "[=-crit", "[ctx];;-crit", "a, -crit"]
    .filter(src => !/<chain>\s*<criticise\/>\s*<\/chain>\s*<\/block>\s*<\/glyph-package>/.test(X(src)));
  const inScope = [["[ctx'x',-crit]", "[ctx'x'-crit]"], ["[in-rwk,-fmt]", "[in-rwk-fmt]"],
                   ["[ctx'x'/eth/-crit]", "/eth/[ctx'x'-crit]"], ["[dfn x=-crit]", "[dfn x= -crit]"]]
    .filter(p => X(p[0]) !== X(p[1]) || X(p[0]).indexOf("<chain>") === -1);
  const everyName = [].concat(Object.keys(VOCAB.MODE), Object.keys(VOCAB.STRUCT), Object.keys(VOCAB.META),
                              Object.keys(VOCAB.ALIAS), Object.keys(VOCAB.INSTR), Object.keys(VOCAB.SESSION))
    .map(nm => nm.toLowerCase())
    .filter(nm => ["-", "a -", ";-", "a,-", "/eth/-", "[raw]x[/raw]-", "--"].some(p => links(p + nm) !== 1));
  ok("LK-09", "depois de `;`, de `,`, de um humor, de um cercado e no comeco, o elo e do escopo em que esta",
     atBlock.length ? "o elo nao ficou no bloco: " + atBlock.join(", ")
       : inScope.length ? "o elo nao ficou no escopo: " + inScope.map(p => p[0]).join(", ")
       : everyName.length ? "nao viraram elo: " + [...new Set(everyName)].join(", ") : null);

  /* com espaco depois do `-`: so onde o `-` ja esta no lugar de um elo -- um
     comando, o operando ou o `]` antes dele, na mesma linha; depois de prosa,
     no comeco ou depois de uma quebra de linha, `- nome` e travessao e item de lista */
  const spacedLinks = [["[ctx] - crit", "[ctx]-crit"], ["[ctx'x' - crit]", "[ctx'x'-crit]"],
                       ["[ctx - crit]", "[ctx-crit]"], ["[in-rwk - fmt]", "[in-rwk-fmt]"], ["[ctx] -\tcrit", "[ctx]-crit"]]
    .filter(p => X(p[0]) !== X(p[1]));
  const spacedProse = ["x - crit", "- crit", "[ctx]\n- crit", "[ctx] -- crit", "[ctx] -\ncrit", "[ctx]; - crit", "x - y"]
    .filter(src => links(src) !== 0);
  ok("LK-10", "com espaco depois do `-`, o elo so onde o `-` ja esta no lugar de um",
     spacedLinks.length ? "nao e o elo: " + spacedLinks.map(p => p[0]).join(", ")
       : spacedProse.length ? "a prosa virou elo: " + spacedProse.join(", ") : null);

  /* uma corrida de tracos que abre palavra e um elo so; `[--` segue o template */
  const runs = [["--crit", "-crit"], ["[ctx]--crit", "[ctx]-crit"], ["[ctx --crit]", "[ctx -crit]"],
                ["[in--rwk]", "[in-rwk]"], ["a ---crit", "a -crit"]].filter(p => X(p[0]) !== X(p[1]));
  ok("LK-11", "`--crit` e um elo, e uma corrida de tracos e um so",
     runs.length ? "outro documento: " + runs.map(p => p[0]).join(", ")
       : G.tokenize("[--crit]")[0].k !== "tpl" ? "[--crit] deixou de ser template"
       : ["a--crit", "--zzz", "[ctx]--critx"].some(src => links(src) !== 0) ? "a prosa virou elo" : null);

  /* o texto depois do dois-pontos termina num elo: o elo e do comando, nunca
     do texto, que fica no documento como o operando que a forma [x'texto' escreve */
  const named = [["[ctx:'x'-crit]", "[ctx'x'-crit]"], ["[ctx: 'x' -crit]", "[ctx'x'-crit]"], ["[ctx: foo -crit]", "[ctx'foo'-crit]"]]
    .filter(([src, lit]) => X(src) !== X(lit) ||
      !/<context>\s*<user-input>(x|foo)<\/user-input>\s*<chain>\s*<criticise\/>\s*<\/chain>\s*<\/context>/.test(X(src)));
  ok("LK-12", "o texto depois do dois-pontos termina num elo",
     named.length ? "o texto levou o elo: " + named.map(p => p[0] + " -> " + JSON.stringify(X(p[0]))).join(" | ")
       : X("[ctx:-crit]") !== X("[ctx-crit]") ? "[ctx:-crit] nao e [ctx-crit]" : null);

  /* a volta: cada posicao nova volta como elo, pelo documento e pela arvore */
  const newTrips = ["a -crit", "[ctx foo -crit]", "[ctx];-crit", "[ctx'x',-crit]", "a, -crit", "/eth/-crit",
                    "[ctx'x'/eth/-crit]", "[raw]x[/raw]-crit", "-crit", "--crit", "[ctx] - crit", "[ctx'x' - crit]",
                    "[in--rwk]", "[ctx:'x'-crit]", "[ctx: foo -crit]", "[off]x[on]-crit", "[=-crit",
                    "[--reinforce[ph-rule'a' w -crit]'b']"]
    .filter(src => {
      const x = X(src);
      return !/<(criticise|rework)[\s\/]/.test(x) ||
             X(G.fromXML(x, opts).src) !== x || X(G.fromAST(G.toAST(src, opts), opts).src) !== x;
    });
  ok("LK-13", "fromXML e fromAST devolvem cada posicao nova como elo",
     newTrips.length ? "a volta mudou ou nao ha elo: " + newTrips.join(", ") : null);

  /* a volta nao inventa: prosa com um `-` que abre palavra antes de um nome
     conhecido -- um <off> de outro motor, ou `- nome` depois de uma quebra de
     linha -- volta cercada, e o mesmo documento */
  const block = body => '<glyph-package engine="' + G.VERSION + '">\n  <schema/>\n  <block once="true">\n' + body +
                        '\n  </block>\n</glyph-package>';
  const olds = [block("    <off>a -crit</off>"), block("    <off>--crit</off>"),
                block("    <context>\n      <user-input>x</user-input>\n    </context>\n    <off>- crit</off>")];
  const invented = olds.filter(o => { const b = G.fromXML(o, opts).src; return b.indexOf("[off]") === -1 || X(b) !== o; });
  const bullet = G.fromAST(G.toAST("[ctx'x']\n- crit", opts), opts).src;
  ok("LK-14", "prosa com `-` que abre palavra antes de um nome conhecido volta cercada",
     invented.length ? "voltou como elo ou sem cerca: " + invented.map(o => JSON.stringify(G.fromXML(o, opts).src)).join(" | ")
       : bullet.indexOf("[off]") === -1 || X(bullet) !== X("[ctx'x']\n- crit") ? "fromAST: " + JSON.stringify(bullet) : null);

  return D.length;
}
const rLK = runChainLinkChecks();

/* ------------------------------------------------------------------ *
 * dois-pontos -- a forma `[x: texto]` aposentada (2026-10-25 e 2026-10-26)
 *
 * `:` custa um shift, e o nome e o primeiro parametro digitado como
 * literal, so nos comandos que tem nome. O Regente: "Recogniser, ask only".
 * `[x: texto]` pergunta em `ask` uma vez por dois-pontos, nomeando a forma
 * `[x'texto'`, e o texto segue no documento como operando: cada item entre
 * virgulas e um literal, na ordem escrita, e a forma que a pergunta nomeia
 * emite os mesmos bytes. O `name` existe so no `block`, na `section` e na
 * cerca `[logic]`, pelo primeiro literal; `[logic'calc']…[/logic]` e a cerca
 * nomeada. O AmbiguousSlotOrder se aposenta com o dois-pontos: a ordem e a
 * escrita. A volta nunca escreve dois-pontos. Cada caso foi visto falhando
 * na copia de base antes de contar.
 * ------------------------------------------------------------------ */
function runColonChecks() {
  console.log("\n--- dois-pontos ---");
  const D = [];
  const ok = (id, name, why) => {
    if (why) { console.log("  ✗ " + id + ": " + name); console.log("      " + why); failures.push(id); }
    else { console.log("  ✓ " + id + ": " + name); D.push(id); }
  };
  const opts = { templates: TPL.templates, rules: RULESTORE,
                 expansions: require("../.guidelines/.sources/expansions.json") };
  const X = src => G.toXML(src, opts);
  const codes = (src, o) => G.parse(src, o || opts).gaps.map(g => g.code);
  /* a forma com dois-pontos e a forma que a pergunta nomeia */
  const PAIRS = [["[crit: a,b,c]", "[crit'a','b','c']"], ["[ctx: a = b - c]", "[ctx'a = b - c']"],
                 ["[ctx: 'q' `r`]", "[ctx'q'`r`]"], ["[pt:intro'1.1'[ctx]]", "[pt'intro''1.1'[ctx]]"],
                 ["[--germinate: crit]", "[--germinate'crit']"], ["[ctx: 'a'-crit]", "[ctx'a'-crit]"],
                 ["[ph-a: q]", "[ph-a'q']"], ["[rw-cr: x]", "[rw-cr'x']"], ["[block: a, b]", "[block'a','b']"],
                 ["[val: a]", "[val'a']"], ["[fbk: x]", "[fbk'x']"], ["[ctx: a: b]", "[ctx'a''b']"],
                 ["[ctx:]", "[ctx]"], ["[block:review[req[crit[tgt'the launchpad prompt']]]]", "[block'review'[req[crit[tgt'the launchpad prompt']]]]"],
                 ["[logic:calc]a = 1[/logic]", "[logic'calc']a = 1[/logic]"]];

  /* uma pergunta por dois-pontos, em ask, no dois-pontos, nomeando a forma que o substitui */
  const one = G.parse("[crit: a,b,c]", opts).gaps.filter(g => g.code === "RetiredColon");
  const en = G.parse("[crit: a,b,c]", { ...opts, lang: "en" }).gaps.filter(g => g.code === "RetiredColon");
  const per = PAIRS.filter(([c]) => codes(c).filter(k => k === "RetiredColon").length !== (c.match(/:/g) || []).length);
  ok("CO-01", "o dois-pontos pergunta em ask, uma vez por dois-pontos, e nomeia a forma [x'texto'",
     one.length !== 1 ? "[crit: a,b,c] perguntou " + one.length + " vezes"
       : one[0].sev !== "ask" ? "severidade " + one[0].sev
       : !one[0].at || one[0].at.s !== 5 || one[0].at.e !== 6 ? "a posicao nao e a do dois-pontos: " + JSON.stringify(one[0].at)
       : one[0].plain.indexOf("[crit'a','b','c'") === -1 ? "nao nomeia [crit'a','b','c': " + one[0].plain
       : !en.length || en[0].plain.indexOf("[crit'a','b','c'") === -1 || en[0].msg === one[0].msg ? "sem a mensagem em ingles"
       : per.length ? "perguntas fora de uma por dois-pontos: " + per.map(p => p[0]).join(", ") : null);

  /* o texto fica: a forma com dois-pontos emite os bytes da forma que a pergunta nomeia */
  const moved = PAIRS.filter(([c, l]) => X(c) !== X(l));
  ok("CO-02", "o texto do dois-pontos fica no documento como operando, item por item, na ordem escrita",
     moved.length ? "outro documento: " + moved.map(p => p[0]).join(", ") : null);

  /* nada pergunta duas vezes: a valencia conta os literais como conta qualquer literal */
  const twice = PAIRS.filter(([c, l]) => {
    const a = codes(c).filter(k => k !== "RetiredColon").sort().join(), b = codes(l).sort().join();
    return a !== b;
  });
  ok("CO-03", "fora a pergunta do dois-pontos, as perguntas sao as da forma com literais",
     twice.length ? "perguntou outra coisa: " + twice.map(p => p[0] + " " + codes(p[0]).join(",")).join(" | ") : null);

  /* o no nao carrega o dois-pontos, e AmbiguousSlotOrder nao existe mais para disparar */
  const carried = [], askedOrder = [], named = [];
  PAIRS.forEach(([c]) => {
    const r = G.parse(c, opts);
    r.segments.forEach(sg => G.walk(sg.children, nd => { if (Object.prototype.hasOwnProperty.call(nd, "colon")) carried.push(c); }));
    if (r.gaps.some(g => g.code === "AmbiguousSlotOrder")) askedOrder.push(c);
    G.toAST(c, opts).segments.forEach(function walkAst(n) {
      (n.body || []).forEach(walkAst);
      if (n.type === "Command" && n.name !== null) named.push(c);
    });
  });
  ok("CO-04", "nenhum no carrega `colon`, o AST nao escreve `name` num comando, e AmbiguousSlotOrder nao dispara",
     carried.length ? "carrega colon: " + carried.join(", ")
       : askedOrder.length ? "AmbiguousSlotOrder: " + askedOrder.join(", ")
       : named.length ? "Command.name escrito: " + named.join(", ") : null);

  /* o name e o primeiro literal do block, da section e da part, e so deles */
  const blk = X("[block'review'[ctx'x']][ref'review']");
  const sec = X("[section'intro'[ctx'x']]");
  const prt = X("[block'b'[pt'1.1'[ctx'x']]]");
  const others = ["[ctx'review'[ctx'x']]", "[crit'review']", "[if'ready'[ctx'x']]", "[tpl'x']",
                  "[sum'review'[ctx'x']][block'review']", "[block'']", "[block[ctx'x']'late']"]
    .map(X).join("\n");
  /* the content's names: the schema's <declares> repeats them (EMS-002 ORD-0036) */
  const content = x => x.replace(/<schema>[\s\S]*?<\/schema>/g, "");
  const nameOn = [...new Set(content(blk + sec + prt + others).match(/<[a-z-]+ [^>]*\bname="/g) || [])].map(t => t.slice(1, t.indexOf(" ")));
  ok("CO-05", "o name sai do primeiro literal do block, da section e da part, e de nenhum outro elemento",
     !/<block name="review" binds="review">\n\s*<context>/.test(blk) ? "block: " + JSON.stringify(blk)
       : !/<user-input ref="review">review<\/user-input>/.test(blk) || codes("[block'review'[ctx'x']][ref'review']").includes("UnboundReference")
         ? "a referencia ao block nao resolve"
       : !/<section name="intro" binds="intro">\n\s*<context>/.test(sec) ? "section: " + JSON.stringify(sec)
       : !/<part name="1\.1">\n\s*<context>/.test(prt) ? "part: " + JSON.stringify(prt)
       : nameOn.some(t => t !== "block" && t !== "section" && t !== "part") ? "name em " + nameOn.join(", ")
       : !/<block>\n\s*<user-input ref="review">review<\/user-input>/.test(X("[sum'review'[ctx'x']][block'review']"))
         ? "um literal que e referencia virou name"
       : !/<block>\n\s*<user-input><\/user-input>/.test(X("[block'']")) ? "um literal vazio virou name" : null);

  /* a cerca [logic] se nomeia pelo primeiro literal; sem [/logic] o literal e operando do comando */
  const fence = X("[logic'calc']a = 1[/logic]");
  const unclosed = X("[logic'x']"), tick = X("[logic`calc`]a = 1[/logic]");
  ok("CO-06", "[logic'calc']…[/logic] e a cerca nomeada; [logic'x'] sem [/logic] segue o comando",
     !/<logic name="calc">\n\s*<rule kind="let" var="a">/.test(fence) ? "cerca: " + JSON.stringify(fence)
       : codes("[logic'calc']a = 1[/logic]").length ? "a cerca perguntou: " + codes("[logic'calc']a = 1[/logic]").join(",")
       : tick !== fence ? "a crase nomeia outra cerca"
       : X("[logic:calc]a = 1[/logic]") !== fence ? "[logic:calc] nao e a mesma cerca"
       : !/<logic>\n\s*<user-input>x<\/user-input>\n\s*<\/logic>/.test(unclosed) || codes("[logic'x']").length ? "[logic'x']: " + JSON.stringify(unclosed)
       : !codes("[logic]").includes("UnclosedLogic") || X("[logic-dano]\nhp = 1\n[/logic]").indexOf('<logic name="dano">') === -1
         ? "[logic] e [logic-nome] mudaram" : null);

  /* a volta nunca escreve dois-pontos, e devolve os mesmos bytes */
  const colonIn = s => /\[(?:--)?[A-Za-z][A-Za-z0-9_.-]*\s*:/.test(s.replace(/'[^'\n]*'|`[^`]*`/g, "''"));
  const back = PAIRS.map(p => p[0]).concat(["[block'review'[ctx'x']]", "[section'my part'[ctx]]", "[logic q]a -> b[/logic]"])
    .filter(src => {
      const x = X(src), bx = G.fromXML(x, opts).src, ba = G.fromAST(G.toAST(src, opts), opts).src;
      return colonIn(bx) || colonIn(ba) || X(bx) !== x || X(ba) !== x;
    });
  const PKG = b => '<glyph-package engine="' + G.VERSION + '">\n  <schema/>\n  <block once="true">\n' + b + '\n  </block>\n</glyph-package>';
  const legacy = [[PKG('<context name="a, b"/>'), "[ctx'a, b']"], [PKG('<block name="review"><context/></block>'), "[block'review'[ctx]]"],
                  [PKG('<logic name="q"><rule kind="let"><source>a = 1</source></rule></logic>'), "[logic'q']\na = 1\n[/logic]"],
                  [PKG('<part name="intro" n="1.1"/>'), "[pt'intro''1.1']"], [PKG('<part n="1.1"/>'), "[pt'1.1']"], [PKG('<template><user-input>x</user-input></template>'), "[tpl'x']"]]
    .filter(([x, want]) => G.fromXML(x, opts).src !== want);
  const env = { type: "GlyphAST", schema: 2, projection: "full", segments: [{ body: [
    { type: "Command", raw: "ctx", canonical: "CTX", name: "a, b", body: [] },
    { type: "Logic", name: "q", rules: [{ source: "a = 1" }] }] }] };
  const envBack = G.fromAST(env, opts).src;
  ok("CO-07", "fromXML e fromAST nunca escrevem dois-pontos: o name volta como literal",
     back.length ? "a volta mudou ou escreveu dois-pontos: " + back.join(", ")
       : legacy.length ? "XML antigo: " + legacy.map(l => JSON.stringify(G.fromXML(l[0], opts).src) + " != " + l[1]).join(" | ")
       : envBack !== "[ctx'a, b'][logic'q']\na = 1\n[/logic]" ? "envelope com name: " + JSON.stringify(envBack) : null);

  return D.length;
}
const rCO = runColonChecks();


/* ------------------------------------------------------------------ *
 * o bundle da Ordem -- ORD-0001, numerado como um ADR
 *
 * Ate aqui `baixar` entregava UMA aba por clique, com o nome `glyph.ext`.
 * Quatro cliques e quatro renomeacoes para ter uma Ordem, que e o trabalho
 * que esta ferramenta existe para nao criar -- e o painel de destino dizia,
 * na propria tela, que seria lido "pelo emissor de bundle", que nunca tinha
 * sido escrito.
 *
 * O ZIP e escrito aqui dentro, metodo `store`, porque zero dependencia e
 * propriedade deste repositorio e nao acidente.
 * ------------------------------------------------------------------ */
function runBundleChecks() {
  console.log("\n--- bundle da Ordem ---");
  const D = [];
  const ok = (id, name, why) => {
    if (why) { console.log("  \u2717 " + id + ": " + name); console.log("      " + why); failures.push(id); }
    else { console.log("  \u2713 " + id + ": " + name); D.push(id); }
  };
  const fsx = require("fs"), px = require("path"), cp = require("child_process");
  const ROOT = px.resolve(__dirname, "..");

  /* um leitor de zip minimo, so o suficiente para conferir o que foi escrito:
     percorre os cabecalhos locais e recalcula o CRC de cada entrada */
  const readZip = buf => {
    const u = new Uint8Array(buf), out = [];
    const r16 = o => u[o] | (u[o + 1] << 8);
    const r32 = o => (u[o] | (u[o + 1] << 8) | (u[o + 2] << 16) | (u[o + 3] << 24)) >>> 0;
    let i = 0;
    while (i + 4 <= u.length && r32(i) === 0x04034B50) {
      const crc = r32(i + 14), size = r32(i + 22), nlen = r16(i + 26), elen = r16(i + 28);
      const name = Buffer.from(u.slice(i + 30, i + 30 + nlen)).toString("utf8");
      const data = u.slice(i + 30 + nlen + elen, i + 30 + nlen + elen + size);
      out.push({ name, size, crc, data });
      i += 30 + nlen + elen + size;
    }
    return out;
  };

  const tmp = px.join(ROOT, ".ord-gate");
  try {
    fsx.mkdirSync(tmp, { recursive: true });
    const srcFile = px.join(tmp, "fonte.pgml");
    fsx.writeFileSync(srcFile, "[in[tgt`acentuacao e c-cedilha: fichação`]]", "utf8");
    const run = args => cp.execFileSync(process.execPath,
      [px.join(ROOT, "scripts", "glyph-cli.js")].concat(args),
      { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });

    run(["--file", srcFile, "--bundle", "--out", tmp]);
    const first = px.join(tmp, "ORD-0001.zip");
    ok("ZP-01", "emite ORD-0001 na primeira vez",
       fsx.existsSync(first) ? null : "nao escreveu " + first);

    /* a numeracao de ADR: le a pasta e continua de onde parou */
    run(["--file", srcFile, "--bundle", "--out", tmp]);
    ok("ZP-02", "e continua em ORD-0002, lendo a pasta",
       fsx.existsSync(px.join(tmp, "ORD-0002.zip")) ? null
         : "o numero nao avancou -- a pasta nao foi lida");

    const entries = readZip(fsx.readFileSync(first));
    ok("ZP-03", "o bundle tem as quatro projecoes mais o manifesto",
       entries.length === 5 &&
       [".pgml", ".xml", ".json", ".hgml", ".manifest.json"]
         .every(ext => entries.some(e => e.name === "ORD-0001" + ext))
         ? null : "tem " + entries.length + ": " + entries.map(e => e.name).join(", "));

    /* o CRC de cada entrada tem de bater com os bytes gravados, senao o
       descompactador do Autor da Ordem recusa o arquivo inteiro */
    const bad = entries.filter(e => G_ZIP.crc32(e.data) !== e.crc);
    ok("ZP-04", "o CRC de cada entrada confere com os bytes",
       bad.length ? "CRC errado em: " + bad.map(e => e.name).join(", ") : null);

    /* acento tem de voltar identico: o nome e o conteudo vao em UTF-8 e o
       bit 11 do cabecalho diz isso */
    const pgml = entries.find(e => e.name === "ORD-0001.pgml");
    const back = Buffer.from(pgml.data).toString("utf8");
    ok("ZP-05", "o conteudo volta byte a byte, acentos incluidos",
       back === fsx.readFileSync(srcFile, "utf8") ? null
         : "voltou diferente: " + JSON.stringify(back.slice(0, 80)));

    /* um ID e ORD-#### seguido de nada ou de um ponto: ORD-2026-08-30-01 e um
       ID datado, e lido como o numero 2026 faria a proxima sair ORD-2027 */
    fsx.writeFileSync(px.join(tmp, "ORD-2026-08-30-01.pgml"), "[nt'datada']", "utf8");
    run(["--file", srcFile, "--bundle", "--out", tmp]);
    ok("ZP-06", "um ID datado no destino nao vira numero",
       fsx.existsSync(px.join(tmp, "ORD-0003.zip")) ? null
         : "saiu " + fsx.readdirSync(tmp).filter(n => /\.zip$/.test(n)).join(", "));

    /* a serie: --out numa pasta EMS-### escreve a ORD como a pasta ORD-####/,
       com os cinco arquivos que o zip leva, e numera pelas pastas ORD daquela
       serie sozinha. Ao lado delas: a spec, um rascunho ORD-0007.pgml (arquivo,
       nao pasta) e uma pasta de ID datado -- nenhum dos tres conta */
    const orders = px.join(tmp, ".guidelines", ".orders");
    const ems = px.join(orders, "EMS-001");
    fsx.mkdirSync(px.join(ems, "ORD-2026-08-30-01"), { recursive: true });
    fsx.writeFileSync(px.join(ems, "EMS-001.pgml"), "[nt'a spec']", "utf8");
    fsx.writeFileSync(px.join(ems, "ORD-0007.pgml"), "[nt'rascunho']", "utf8");
    const five = id => [".pgml", ".xml", ".json", ".hgml", ".manifest.json"].map(ext => id + ext);
    const folder = (dir, id) => {
      const at = px.join(dir, id);
      if (!fsx.existsSync(at) || !fsx.statSync(at).isDirectory())
        return "nao ha pasta " + id + "/ -- a serie tem: " + fsx.readdirSync(dir).join(", ");
      const has = fsx.readdirSync(at).sort(), want = five(id).sort();
      return has.join() === want.join() ? null : id + "/ tem: " + has.join(", ");
    };
    run(["--file", srcFile, "--bundle", "--out", ems]);
    ok("ZP-07", "numa serie, a primeira vez escreve a pasta ORD-0001/ com os cinco arquivos",
       folder(ems, "ORD-0001"));

    run(["--file", srcFile, "--bundle", "--out", ems]);
    ok("ZP-08", "e a segunda, ORD-0002/, contando so as pastas ORD da serie",
       folder(ems, "ORD-0002"));

    /* a pasta leva o que o zip leva: a fonte byte a byte, as tres projecoes
       iguais as do zip da mesma fonte, e o manifesto com a ORD e os arquivos */
    const inFolder = name => {
      const f = px.join(ems, "ORD-0001", name);
      return fsx.existsSync(f) ? fsx.readFileSync(f, "utf8") : null;
    };
    const differ = [".xml", ".json", ".hgml"].filter(ext => {
      const z = entries.find(e => e.name === "ORD-0001" + ext);
      return inFolder("ORD-0001" + ext) !== Buffer.from(z.data).toString("utf8");
    });
    let man = null;
    try { man = JSON.parse(inFolder("ORD-0001.manifest.json")); } catch (e) { /* segue nulo */ }
    ok("ZP-09", "a pasta leva o que o zip leva: fonte, projecoes e manifesto",
       inFolder("ORD-0001.pgml") !== fsx.readFileSync(srcFile, "utf8") ? "a fonte voltou diferente"
         : differ.length ? "difere do zip: " + differ.join(", ")
         : !man || man.order !== "ORD-0001" || man.files.join() !== five("ORD-0001").slice(0, 4).join()
           ? "manifesto: " + JSON.stringify(man) : null);

    /* a contagem reinicia em cada serie */
    const ems2 = px.join(orders, "EMS-002");
    fsx.mkdirSync(ems2);
    run(["--file", srcFile, "--bundle", "--out", ems2]);
    ok("ZP-10", "a contagem reinicia em cada serie", folder(ems2, "ORD-0001"));

    /* o plugin acha a ORD de uma serie: --from EMS-001/ORD-0002 e o caminho da
       pasta dela respondem o mesmo que o .pgml de dentro */
    const plugin = args => {
      try {
        return cp.execFileSync(process.execPath,
          [px.join(ROOT, "scripts", "glyph-plugin.js")].concat(args),
          { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
      } catch (e) { return { failed: String(e.stderr || e.message).trim() }; }
    };
    const direct = run(["--file", px.join(ems, "ORD-0002", "ORD-0002.pgml"), "--xml"]);
    const sameAs = got => typeof got !== "string" ? got.failed
      : got === direct ? null : "respondeu outro XML";
    ok("ZP-11", "o plugin acha a ORD pela serie: --from EMS-001/ORD-0002",
       sameAs(plugin(["--root", tmp, "--from", "EMS-001/ORD-0002", "--xml"])));
    ok("ZP-12", "e pelo caminho da pasta dela",
       sameAs(plugin(["--root", tmp, "--from", px.join(ems, "ORD-0002"), "--xml"])));

    /* o comando de bundle le a serie. As sondas de ls e sed do bundle.md sao
       avaliadas aqui pelo que nomeiam -- os globs e o intervalo --, sem shell,
       porque a suite nao depende de bash; o README da serie declara uma Ordem
       aberta e uma fechada, e so a aberta pode sair */
    fsx.writeFileSync(px.join(ems, "README.md"), "# EMS-001\n\n## A Ordem aberta\n\n" +
      "- `EMS-001/ORD-0002` aberta\n\n## Ordens fechadas\n\n- `EMS-001/ORD-0001` fechada\n", "utf8");
    const leaf = fsx.readFileSync(px.join(ROOT, "commands", "repo-config", "guidelines",
                                          "orders", "bundle.md"), "utf8");
    const probes = [];
    leaf.replace(/^!`((?:ls|sed) .*) 2>\/dev\/null \|\| true`$/gm, (m, c) => probes.push(c));
    const glob = g => {
      const re = new RegExp("^" + g.split("*").map(s => s.replace(/[.+?^${}()|[\]\\]/g, "\\$&"))
                                     .join("[^/.][^/]*") + "$");
      const found = [];
      const walk = (rel, depth) => {
        if (re.test(rel)) found.push(rel);
        const abs = px.join(tmp, rel);
        if (depth < 5 && fsx.statSync(abs).isDirectory())
          fsx.readdirSync(abs).sort().forEach(n => walk(rel ? rel + "/" + n : n, depth + 1));
      };
      walk("", 0);
      return found;
    };
    const said = probes.map(c => {
      const words = c.match(/'[^']*'|\S+/g), args = words.slice(1).filter(w => w[0] !== "-");
      if (words[0] === "ls") {
        const dirOnly = words.slice(1).some(w => /^-\w*d/.test(w));
        return args.map(glob).flat().map(p => dirOnly || !fsx.statSync(px.join(tmp, p)).isDirectory()
          ? p : fsx.readdirSync(px.join(tmp, p)).join("\n")).join("\n");
      }
      const range = /^'\/(.*)\/,\/(.*)\/p'$/.exec(args[0]);
      if (!range) return "";
      const [from, to] = [new RegExp(range[1]), new RegExp(range[2])];
      let inside = false;
      return args.slice(1).map(glob).flat().map(f => fsx.readFileSync(px.join(tmp, f), "utf8"))
        .join("").split("\n").filter(line => inside ? (inside = !to.test(line), true)
                                                     : (inside = from.test(line))).join("\n");
    }).join("\n");
    ok("ZP-13", "as sondas do bundle listam as pastas ORD de cada serie",
       /EMS-001\/ORD-0002/.test(said) ? null : "nao viram EMS-001/ORD-0002: " + JSON.stringify(said));
    ok("ZP-14", "e leem a Ordem aberta do README da serie, e so ela",
       !/ORD-0002` aberta/.test(said) ? "a Ordem aberta nao foi lida"
         : /ORD-0001` fechada/.test(said) ? "leram alem da secao aberta" : null);

    /* o relogio (pergunta 16 da EMS-001): com SOURCE_DATE_EPOCH, o momento e
       dele -- o emitted do manifesto e o horario do zip --, e o horario do zip
       e UTC. O TZ do filho fica em Sao Paulo, para que um relogio local e um
       UTC nao coincidam nem numa maquina em UTC */
    const EPOCH = Date.UTC(2026, 8, 26, 1, 30, 0) / 1000;
    const stamped = dir => {
      fsx.mkdirSync(dir, { recursive: true });
      cp.execFileSync(process.execPath, [px.join(ROOT, "scripts", "glyph-cli.js"), "--file", srcFile, "--bundle", "--out", dir],
        { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"],
          env: Object.assign({}, process.env, { SOURCE_DATE_EPOCH: String(EPOCH), TZ: "America/Sao_Paulo" }) });
      return fsx.readFileSync(px.join(dir, "ORD-0001.zip"));
    };
    const za = stamped(px.join(tmp, "epoch-a")), zb = stamped(px.join(tmp, "epoch-b"));
    const manifest = readZip(za).find(e => e.name === "ORD-0001.manifest.json");
    const emitted = manifest ? JSON.parse(Buffer.from(manifest.data).toString("utf8")).emitted : null;
    ok("ZP-15", "com SOURCE_DATE_EPOCH, dois zips da mesma fonte sao os mesmos bytes, e o manifesto diz o momento",
       !za.equals(zb) ? "os dois zips diferem"
         : emitted !== new Date(EPOCH * 1000).toISOString() ? "emitted: " + emitted : null);
    const dosTime = za[10] | (za[11] << 8), dosDate = za[12] | (za[13] << 8);
    ok("ZP-16", "o horario do zip e UTC",
       dosTime === ((1 << 11) | (30 << 5)) && dosDate === (((2026 - 1980) << 9) | (9 << 5) | 26) ? null
         : "gravou " + (dosTime >> 11) + ":" + ((dosTime >> 5) & 63) + " de " + (dosDate & 31) + "/" + ((dosDate >> 5) & 15));
  } finally {
    try { fsx.rmSync(tmp, { recursive: true, force: true }); } catch (e) { /* ja foi */ }
  }
  return D.length;
}
const rZP = runBundleChecks();

/* ------------------------------------------------------------------ *
 * a series bundle through the plugin is the Rust binary's (EMS-002 ORD-0041,
 * the Regent's CO-2 of 2026-11-22): the plugin hands it to an installed
 * glyph of this version, or refuses by name and writes nothing. The binary
 * here is the workspace's own build, named by GLYPH_BIN.
 * ------------------------------------------------------------------ */
function runPluginBundleChecks() {
  console.log("\n--- series bundle through the plugin ---");
  const D = [];
  const ok = (id, name, why) => {
    if (why) { console.log("  ✗ " + id + ": " + name); console.log("      " + why); failures.push(id); }
    else { console.log("  ✓ " + id + ": " + name); D.push(id); }
  };
  const fsx = require("fs"), px = require("path"), cp = require("child_process");
  const ROOT = px.resolve(__dirname, "..");
  const built = cp.spawnSync("cargo", ["build", "-q", "--manifest-path", px.join(ROOT, "rust", "Cargo.toml"),
                                       "-p", "glyph-cli", "--bin", "glyph"], { encoding: "utf8" });
  const bin = px.join(ROOT, "rust", "target", "debug", process.platform === "win32" ? "glyph.exe" : "glyph");
  const tmp = px.join(ROOT, ".ord-gate-plugin"), series = px.join(tmp, "EMS-098"), flat = px.join(tmp, "out");
  const plugin = (src, out, env) => {
    fsx.writeFileSync(px.join(tmp, "src.pgml"), src, "utf8");
    return cp.spawnSync(process.execPath, [px.join(ROOT, "scripts", "glyph-plugin.js"), "--from",
      px.join(tmp, "src.pgml"), "--bundle", "--out", out],
      { encoding: "utf8", env: Object.assign({}, process.env, env) });
  };
  const written = dir => fsx.readdirSync(dir).filter(n => /^\.?ORD-/.test(n));
  try {
    fsx.rmSync(tmp, { recursive: true, force: true });
    fsx.mkdirSync(series, { recursive: true });
    fsx.mkdirSync(flat, { recursive: true });
    const cfg = JSON.parse(fsx.readFileSync(px.join(ROOT, ".guidelines", ".orders", "EMS-003", "EMS.json"), "utf8"));
    fsx.writeFileSync(px.join(series, "EMS.json"),
      JSON.stringify(Object.assign({}, cfg, { id: "EMS-098", title: "a probe", engine: G.VERSION }), null, 2) + "\n");
    const asked = cp.spawnSync(bin, ["--version"], { encoding: "utf8" });
    ok("PB-01", "the binary answers --version with the engine's version and nothing else",
       built.status !== 0 ? "cargo build failed: " + String(built.stderr).trim()
         : asked.stdout !== G.VERSION + "\n" ? "it answered " + JSON.stringify(asked.stdout) : null);

    const gone = plugin("[block'ORD-0001-a' [ref'EMS']]", series, { GLYPH_BIN: px.join(tmp, "nowhere.exe") });
    ok("PB-02", "with no glyph where the plugin looks, a series bundle is refused by name and nothing is written",
       gone.status !== 2 || !/runs the installed glyph.*does not exist/.test(gone.stderr) ? "exit " + gone.status + ": " + gone.stderr.trim()
         : written(series).length ? "wrote " + written(series).join(", ") : null);

    const other = plugin("[block'ORD-0001-a' [ref'EMS']]", series, { GLYPH_BIN: process.execPath });
    ok("PB-03", "a glyph that answers another version is refused by name, and nothing is written",
       other.status !== 2 || !/answers no version/.test(other.stderr) ? "exit " + other.status + ": " + other.stderr.trim()
         : written(series).length ? "wrote " + written(series).join(", ") : null);

    const rust = plugin("[block'ORD-0001-a' [ref'EMS']]", series, { GLYPH_BIN: bin });
    let man = null;
    try { man = JSON.parse(fsx.readFileSync(px.join(series, "open", "ORD-0001", "ORD-0001.manifest.json"), "utf8")); } catch (e) { /* none */ }
    ok("PB-04", "the installed glyph writes the series bundle into open/, and its manifest carries the claim as relates",
       rust.status !== 0 ? "exit " + rust.status + ": " + rust.stderr.trim()
         : !man || !Array.isArray(man.relates) || man.relates[0].order !== "EMS" ? "manifest: " + JSON.stringify(man) : null);

    const bad = plugin("[block'ORD-0002-b' [ref'nem']]", series, { GLYPH_BIN: bin });
    ok("PB-05", "a claim the series does not answer is refused through the plugin, and nothing is written",
       bad.status !== 2 || !/\[fix\] NemOutsideNem/.test(bad.stderr) ? "exit " + bad.status + ": " + bad.stderr.trim()
         : fsx.existsSync(px.join(series, "open", "ORD-0002")) ? "ORD-0002 was written" : null);

    const loose = plugin("[block'x' [ref'EMS']]", flat, { GLYPH_BIN: px.join(tmp, "nowhere.exe") });
    ok("PB-06", "a bundle outside a series stays the JS's, with no installed glyph needed",
       loose.status !== 0 ? "exit " + loose.status + ": " + loose.stderr.trim()
         : !fsx.existsSync(px.join(flat, "ORD-0001.zip")) ? "no ORD-0001.zip" : null);
  } finally {
    try { fsx.rmSync(tmp, { recursive: true, force: true }); } catch (e) { /* already gone */ }
  }
  return D.length;
}
const rPB = runPluginBundleChecks();

/* ------------------------------------------------------------------ *
 * PIN, step 6 of the trail (EMS-002 ORD-0044, N1 a to N4 a of 2026-11-21):
 * one command whose chained operand chooses its form — `if`, `else` and
 * `case`, words of its own valid only there — or the type whose attribute
 * it pins, and one element, <pin form> or <pin type>.
 * ------------------------------------------------------------------ */
function runPinChecks() {
  console.log("\n--- PIN ---");
  const D = [];
  const ok = (id, name, why) => {
    if (why) { console.log("  ✗ " + id + ": " + name); console.log("      " + why); failures.push(id); }
    else { console.log("  ✓ " + id + ": " + name); D.push(id); }
  };
  const opts = { templates: TPL.templates, rules: RULESTORE,
                 expansions: require("../.guidelines/.sources/expansions.json") };
  const FORMS = [
    ["[pin-if'ok'[nt'x']]", '<pin form="if" alias="ok" binds="ok">'],
    ["[pin-case'v'[nt'z']]", '<pin form="case" value="v" binds="v">'],
    ["[pin-else[nt'y']]", '<pin form="else">'],
    ["[pin-rev]", '<pin type="rev"/>'],
    ["[pin]", "<pin/>"]
  ];
  const off = FORMS.filter(([src, want]) => G.toXML(src, opts).indexOf("\n    " + want + "\n") === -1 &&
                                          G.toXML(src, opts).indexOf("\n    " + want) === -1);
  ok("PN-01", "each form of a PIN is one element, its form or its type an attribute",
     off.length ? off.map(([src]) => src + " emits " + G.toXML(src, opts).split("\n")[3].trim()).join(" | ") : null);

  const fix = src => G.parse(src, opts).gaps.filter(g => g.sev === "fix").map(g => g.code);
  const words = [["[else'x']", "UnknownCommand"], ["[case'x']", "UnknownCommand"], ["[pin-foo]", "UnknownCommand"]];
  const kept = words.filter(([src, code]) => fix(src).indexOf(code) === -1).map(([src]) => src)
    .concat(FORMS.filter(([src]) => fix(src).length).map(([src]) => src + " refused"));
  ok("PN-02", "else and case are words only chained to a PIN; anywhere else they are outside the vocabulary",
     kept.length ? kept.join(" | ") : null);

  const xmlBack = FORMS.filter(([src]) => {
    const x = G.toXML(src, opts);
    return G.toXML(G.fromXML(x, opts).src, opts) !== x;
  }).map(([src]) => src);
  ok("PN-03", "every form comes back from the XML to a source that emits it again",
     xmlBack.length ? xmlBack.join(" | ") : null);

  const astBack = FORMS.filter(([src]) => {
    const back = G.fromAST(G.toAST(src, opts), opts);
    return G.toXML(back.src, opts) !== G.toXML(src, opts);
  }).map(([src]) => src);
  ok("PN-04", "and from the AST, where the form is the PIN's name word",
     astBack.length ? astBack.join(" | ") : null);

  const burnt = FORMS.filter(([src]) => G.parse(G.toHGML(src, opts), opts).gaps.some(g => g.sev === "fix")).map(([src]) => src);
  ok("PN-05", "the burn of every form rereads with nothing refused",
     burnt.length ? burnt.map(src => src + ": " + G.toHGML(src, opts).replace(/\s+/g, " ")).join(" | ") : null);

  const frame = VOCAB.CATS.filter(c => c.id === "frame")[0];
  ok("PN-06", "PIN sits in the Frame category, and holding its snippet makes it no imperative",
     !frame || !frame.items.some(i => i[0] === "PIN") ? "PIN is not in the Frame category"
       : /imperative=/.test(G.toXML("[pin-else[nt'y']]", opts)) ? "a PIN is written imperative" : null);
  return D.length;
}
const rPN = runPinChecks();


/* ------------------------------------------------------------------ *
 * global store registration — the tripwire for splitting the core
 *
 * Every bucket above routes its stores through `opts`, deliberately, so the
 * suite does not depend on module global state or on test order. That is the
 * right call for those buckets and it leaves one path with no coverage at all:
 * `useTemplates` / `useRules` / `useExpansions` register into closure-private
 * state that the emitters read, and nothing here ever exercised it.
 *
 * Which matters because that closure is about to be cut into modules. If the
 * split ever produces two copies of it, a global registration lands in one and
 * the emitter reads the other — silently, because an unregistered store is a
 * valid situation, not an error. The engine would simply stop seeing rules and
 * report nothing. Every bucket above would stay green.
 *
 * So this runs LAST, after every opts-routed bucket, because it is the only
 * thing here that mutates global state on purpose.
 * ------------------------------------------------------------------ */
function runRegistryGuard() {
  console.log("\n--- global store registration — the seam the split must not break ---");
  const D = [];
  const ok = (id, name, why) => {
    if (why) { console.log("  ✗ " + id + ": " + name); console.log("      " + why); failures.push(id); }
    else { console.log("  ✓ " + id + ": " + name); D.push(id); }
  };

  const EXPSTORE = require("../.guidelines/.sources/expansions.json");

  /* each probe reads a different store, so a half-registered engine cannot
     pass by accident: species comes from expansions, the diagnostic from
     rules, the expansion from templates */
  const species = o => { const n = G.toAST("[crit]", o).segments[0].body[0];
                         return n.species + "/" + n.compositionDepth; };
  const ruleHit = o => (G.parse("[mand'x'][opt'x']", o).gaps || [])
                         .map(g => g.sev + ":" + g.code).join(",") || "-";
  const expanded = o => /expanded/.test(G.toXML("[--germinate]", o));

  /* the reference reading, taken the way every other bucket takes it */
  const viaOpts = { species: species({ expansions: EXPSTORE }),
                    rule: ruleHit(WITH_RULES),
                    tpl: expanded(WITH_TPL) };

  G.useExpansions(EXPSTORE);
  G.useRules(RULESTORE);
  G.useTemplates(TPL.templates);

  /* …and now with no opts at all: only the global registration can supply it */
  ok("GS-01", "expansions registered globally reach the AST",
     species({}) === viaOpts.species ? null
       : "opts gave " + viaOpts.species + ", global registration gave " + species({}));
  ok("GS-02", "rules registered globally reach the diagnostics",
     ruleHit({}) === viaOpts.rule ? null
       : "opts gave " + viaOpts.rule + ", global registration gave " + ruleHit({}));
  ok("GS-03", "templates registered globally reach the emitter",
     expanded({}) === viaOpts.tpl ? null
       : "opts expanded=" + viaOpts.tpl + ", global registration expanded=" + expanded({}));

  return D.length;
}
const rGS = runRegistryGuard();

/* ------------------------------------------------------------------ *
 * The context — the three stores as one object, with no global fallback
 *
 * Loose `opts.templates/rules/expansions` fall back to the globals store by
 * store, so a call that brings its own templates still gets whatever rules
 * the process loaded: two packages in one process leak into each other. A
 * context (G.createContext) answers for all three or for none. This runs
 * after runRegistryGuard on purpose — the globals are loaded, so a context
 * that leaked would show it here.
 * ------------------------------------------------------------------ */
function runContextGuard() {
  console.log("\n--- context — one object, no fallback ---");
  const D = [];
  const ok = (id, name, why) => {
    if (why) { console.log("  ✗ " + id + ": " + name); console.log("      " + why); failures.push(id); }
    else { console.log("  ✓ " + id + ": " + name); D.push(id); }
  };

  const loose = { templates: TPL.templates, rules: RULESTORE, expansions: require("../.guidelines/.sources/expansions.json") };
  const ctx = G.createContext(loose);
  const CORPUS = [].concat(POSITIVE, INCOMPLETE, INVALID, REGRESSION, LONG,
                           TEMPLATES, CONSTRAINTS, RULE_CASES, ORACLE_COVERAGE, INCLUSION);
  const three = (src, o) => {
    const a = G.toAST(src, o); delete a.version;
    return G.toXML(src, o) + "\n" + JSON.stringify(a) + "\n" + G.toHGML(src, o);
  };
  const differ = CORPUS.filter(c => c && typeof c.src === "string" &&
    (three(c.src, ctx) !== three(c.src, loose) ||
     three(c.src, { context: ctx }) !== three(c.src, loose))).map(c => c.id);
  ok("CX-01", "a context projects the corpus exactly as the loose stores do",
     differ.length ? "differs on " + differ.slice(0, 8).join(", ") : null);

  const ruleCodes = o => (G.parse("[mand'x'][opt'x']", o).gaps || []).map(g => g.code);
  /* the baseline is a loose store that is present and empty — it cannot fall
     back, in this engine or in one without contexts, so it measures the rules
     alone and not the mechanism under test */
  const noRules = ruleCodes(Object.assign({}, loose,
    { rules: Object.assign({}, RULESTORE, { rules: [] }) }));
  const fromRules = ruleCodes(loose).filter(c => noRules.indexOf(c) === -1);
  const leaked = ruleCodes(G.createContext({ templates: TPL.templates }))
    .filter(c => fromRules.indexOf(c) !== -1);
  ok("CX-02", "a context without rules gets none from the globals",
     !fromRules.length ? "the probe fired no rule even with the store — it proves nothing"
       : leaked.length ? "global rules reached it: " + leaked.join(",") : null);

  const expands = o => /expanded/.test(G.toXML("[--germinate]", o));
  ok("CX-03", "templates.json whole and the map inside it read the same, in both doors",
     [G.createContext({ templates: TPL }), { templates: TPL }].every(expands) &&
     !expands(G.createContext({}))
       ? null : "the file's own shape lost the templates in one of the two doors");

  return D.length;
}
const rCX = runContextGuard();

function runOracleCoverage() {
  console.log("\n--- oracle coverage — every declared code fires ---");
  const D = [];
  const opts = { templates: TPL.templates, rules: RULESTORE,
                 expansions: require("../.guidelines/.sources/expansions.json") };
  ORACLE_COVERAGE.forEach(c => {
    const codes = (G.parse(c.src, opts).gaps || []).map(g => g.code);
    if (codes.indexOf(c.code) === -1) {
      console.log("  ✗ " + c.id + ": " + c.code);
      console.log("      fired " + (codes.join(",") || "nothing") + " for " + JSON.stringify(c.src));
      failures.push(c.id);
    } else { console.log("  ✓ " + c.id + ": " + c.code); D.push(c.id); }
  });
  return D.length;
}
const rOC = runOracleCoverage();

/* ------------------------------------------------------------------
 * EMS-001 ORD-0010, ADR B: the engine on stdio, relayed by serve-dev.js.
 * The calls go through `POST /engine` to the engine process and come
 * back as the bytes glyph-protocol.js answers in this process; a GET still
 * serves the page's files, and a request the engine refuses is answered.
 * ------------------------------------------------------------------ */
async function runRelay() {
  console.log("\n--- engine relay — POST /engine to glyph-protocol.js ---");
  const D = [];
  const ok = (id, name, why) => {
    if (why) { console.log("  ✗ " + id + ": " + name); console.log("      " + why); failures.push(id); }
    else { console.log("  ✓ " + id + ": " + name); D.push(id); }
  };
  const PROTOCOL = await import("./glyph-protocol.js");
  const cp = await import("node:child_process");
  const http = await import("node:http");
  const server = cp.spawn(process.execPath, [path.join(__dirname, "serve-dev.js"), "0", "--no-open"],
                          { stdio: ["ignore", "pipe", "inherit"] });
  const port = await new Promise((resolve, reject) => {
    let out = "";
    server.stdout.on("data", c => { out += c; const m = out.match(/localhost:(\d+)\//); if (m) resolve(Number(m[1])); });
    server.on("exit", () => reject(new Error("serve-dev.js exited")));
  });
  const send = (method, url, body) => new Promise((resolve, reject) => {
    const req = http.request({ host: "127.0.0.1", port: port, method: method, path: url }, res => {
      let text = "";
      res.setEncoding("utf8");
      res.on("data", c => { text += c; });
      res.on("end", () => resolve({ status: res.statusCode, text: text }));
    });
    req.on("error", reject);
    req.end(body);
  });
  const SRC = "[crit'the parser'][logic-risk[x = 2][/logic]";
  const calls = [
    { call: "tokenize", src: SRC }, { call: "classify", name: "crit" }, { call: "suggest", name: "crti" },
    { call: "elName", canonical: "CRIT", tier: "instr", gloss: "Criticise" }, { call: "parseLogic", name: "risk", body: "x = 2\ny > x" },
    { call: "expandExpr", raw: "a && !b" }, { call: "freeVars", raw: "y > x" }, { call: "parse", src: SRC, lang: "pt" },
    { call: "toXML", src: SRC }, { call: "toAST", src: SRC, projection: "panel" }, { call: "toHGML", src: SRC },
    { call: "fromXML", xml: G.toXML(SRC, { templates: TPL.templates, rules: RULESTORE }) }
  ];
  try {
    for (const [k, q] of calls.entries()) {
      const line = JSON.stringify(q), r = await send("POST", "/engine", line);
      ok("RL-" + String(k + 1).padStart(2, "0"), q.call + " through the relay",
         r.status !== 200 ? "status " + r.status : r.text !== PROTOCOL.answer(line) ? "the relay answered other bytes than the engine: " + r.text.slice(0, 120) : null);
    }
    const bad = await send("POST", "/engine", "nope");
    ok("RL-13", "a line that is not a request is answered", bad.text !== "{\"thrown\":\"bad request\"}" ? bad.text : null);
    const page = await send("GET", "/scripts/glyph-protocol.js");
    ok("RL-14", "a GET still serves the files", page.status !== 200 || page.text.indexOf("ADR B") === -1 ? "status " + page.status : null);
    /* the envelope stops the tree at LIMITS.astDepth, so a page that rebuilds
       its tree from it cannot count what was cut; parse answers the count */
    const DEEP = "[crit".repeat(260) + "'x'" + "]".repeat(260);
    let live = 0;
    G.parse(DEEP, { templates: TPL.templates, rules: RULESTORE }).segments
      .forEach(sg => G.walk(sg.children, nd => { if (nd.canonical) live++; }));
    const deep = JSON.parse(PROTOCOL.answer(JSON.stringify({ call: "parse", src: DEEP }))).ok;
    ok("RL-15", "parse counts every command, past the envelope's depth",
       live !== 260 ? "the probe is not deep enough: " + live + " commands"
         : deep.commands !== live ? "answered " + deep.commands + " for " + live : null);
    /* the way back through the relay (EMS-004 ORD-0001) */
    const full = line => JSON.stringify({ call: "fromAST", ast: JSON.parse(PROTOCOL.answer(JSON.stringify({ call: "toAST", src: SRC }))).ok });
    const back = await send("POST", "/engine", full());
    ok("RL-23", "fromAST through the relay",
       back.status !== 200 ? "status " + back.status : back.text !== PROTOCOL.answer(full()) ? "the relay answered other bytes than the engine: " + back.text.slice(0, 120)
         : JSON.parse(back.text).ok.src !== G.fromAST(G.toAST(SRC, { templates: TPL.templates, rules: RULESTORE })).src ? "another source than the JS writes" : null);
  } finally {
    server.kill();
  }

  /* the page behind engine=relay (EMS-002 ORD-0010, question 10 of the
     EMS-001 return, answered c): one request a call, but classify, which the
     page answers from the tables it already loads — a keystroke on L-01 made
     8 005 requests, one classify a command token */
  const TRANSPORT = await import("./glyph-transport.js");
  const answered = line => JSON.parse(PROTOCOL.answer(JSON.stringify(line)));
  const tables = answered({ call: "tables" }).ok;
  const core = TRANSPORT.relayCore(tables);
  const swapped = Object.keys(core).sort();
  const asked = PROTOCOL.CALLS.filter(c => c !== "tables").map(c => c === "toXML" ? "buildXml" : c === "toAST" ? "serializeAST" : c)
    .concat("useTemplates", "toAST", "pins", "defs").sort();     /* pins and defs, the Rust's alone (EMS-004 ORD-0007, ORD-0006) */
  ok("RL-16", "the transport swaps every call the page makes, classify, useTemplates and the plane's toAST among them",
     JSON.stringify(swapped) === JSON.stringify(asked) ? null
       : "swaps " + swapped.join(",") + " — the page asks " + asked.join(","));

  /* the tables of the engine, once at load (EMS-002 ORD-0032, the Regent on
     2026-10-21): what the page reads and what classify reads, and nothing of a
     JS store. Node has no XMLHttpRequest, so an answer here is an answer that
     asked nobody. */
  const READ = ["VERSION", "CATS", "INSTR", "ALIAS", "ALIAS_OF", "STRUCT", "META", "MODE", "EMO", "SESSION",
                "FRAMES", "EDITORIAL_ONLY", "PTBR", "CAT_OF", "LOGIC_OPS", "PUNCT"];
  ok("RL-17", "tables answers what the page reads, ELEMENT_INPUT, BLENDS and the templates",
     (() => {
       if (!tables) return "no tables: " + PROTOCOL.answer("{\"call\":\"tables\"}").slice(0, 120);
       const off = READ.filter(k => JSON.stringify(tables[k]) !== JSON.stringify(G[k]));
       if (off.length) return "other than the core's: " + off.join(",");
       if (JSON.stringify(tables.ELEMENT_INPUT) !== JSON.stringify(G.ELEMENT_INPUT)) return "ELEMENT_INPUT differs";
       if (JSON.stringify(tables.BLENDS) !== JSON.stringify(RULESTORE.rules.filter(r => r.kind === "blend"))) return "BLENDS is not the blend rows in store order";
       return JSON.stringify(tables.templates) !== JSON.stringify(TPL.templates) ? "templates is not the map of the engine" : null;
     })());
  const NAMES = ["", "crit", "CRIT", "cri", "rev", "ctx", "SECTION", "section", "off", "on", "feat", "heavyreview", "HEAVYREVIEW",
                 "zzz", "constructor", "toString", "__proto__", "hasOwnProperty", "self-ref"]
    .concat(Object.keys(G.INSTR), Object.keys(G.ALIAS), Object.keys(G.STRUCT), Object.keys(G.META), Object.keys(G.MODE),
            Object.keys(G.SESSION), Object.keys(G.ELEMENT_INPUT), RULESTORE.rules.filter(r => r.kind === "blend").map(r => r.emit));
  const classes = [undefined, { session: false }].flatMap(o => NAMES.map(n => [n, o]))
    .filter(([n, o]) => JSON.stringify(core.classify(n, o)) !== JSON.stringify(G.classify(n, { rules: RULESTORE, ...o })));
  ok("RL-18", "classify answers from the tables, with no request, as the engine does on every name",
     classes.length ? classes.length + " differ, the first " + JSON.stringify(classes[0]) : null);

  /* a request carries only what differs, named by its digest (question 11, c):
     nothing the page holds as the engine holds it, and an empty set is no field */
  const sets = [];
  /* the digest is the engine's ck (EMS-004 ORD-0002): the spy answers it as the engine does, and it carries no templates */
  const spy = TRANSPORT.relayCore(tables, q => {
    if (q.call === "ck") return answered(q).ok;
    sets.push(q.differ);
    return q.call === "parse" ? { ast: { segments: [] }, gaps: [], commands: 0 } : "";
  });
  spy.useTemplates({ templates: TPL.templates });
  spy.parse("[nt'a']");
  const mine = { mine: { body: "[nt'mine']" } };
  spy.useTemplates({ templates: { ...TPL.templates, ...mine } });
  spy.parse("[nt'b']");
  const over = { germinate: { body: "[nt'the page']" } };
  spy.useTemplates({ templates: { ...TPL.templates, ...over } });
  ["parse", "toHGML"].forEach(c => spy[c]("[nt'c']"));
  const carried = sets.map(d => JSON.stringify(d));
  const named = t => JSON.stringify({ digest: G.ck(JSON.stringify(t)), templates: t });
  ok("RL-19", "a request carries only the templates that differ, named by their digest",
     carried[0] !== undefined ? "the same templates travelled: " + carried[0]
       : carried[1] !== named(mine) ? "a new template travelled as " + carried[1]
         : carried[2] !== named(over) || carried[3] !== named(over) ? "an override travelled as " + carried[2] : null);

  /* the engine, over its own stores, with what differs laid on top: the bytes the
     JS path gives for the store the page merges */
  const merged = { ...TPL.templates, ...mine, ...over };
  const differ = { mine: mine.mine, germinate: over.germinate };
  const repo = { rules: RULESTORE, expansions: require("../.guidelines/.sources/expansions.json") };
  const named2 = { digest: G.ck(JSON.stringify(differ)), templates: differ };
  const USE = "[--mine][--germinate'a']";
  const through = [["toXML", s => G.toXML(s, { templates: merged, ...repo })], ["toHGML", s => G.toHGML(s, { templates: merged, ...repo })],
                   ["toAST", s => G.toAST(s, { templates: merged, ...repo })]]
    .filter(([c, f]) => JSON.stringify(answered({ call: c, src: USE, differ: named2 }).ok) !== JSON.stringify(f(USE))).map(([c]) => c);
  const unmerged = answered({ call: "toAST", src: USE }).ok;
  const moved = answered({ call: "toAST", src: USE, differ: named2 }).ok;
  ok("RL-20", "what differs expands, overrides and moves the digest of the envelope, as the JS path does",
     through.length ? "differs from the JS path: " + through.join(",")
       : !moved || !moved.stores || moved.stores.templates !== G.ck(JSON.stringify(merged)) ? "the envelope hashes another store"
         : unmerged.stores.templates === moved.stores.templates ? "the digest of the envelope did not move" : null);

  /* what a request brings is refused by name, never guessed */
  const MISMATCH = "differ: the templates do not match their digest", SHAPE = "differ: not a digest and templates";
  const wrong = [[{ digest: "0", templates: differ }, MISMATCH], [null, SHAPE], [7, SHAPE], [[], SHAPE], [{}, SHAPE],
                 [{ digest: 7, templates: differ }, SHAPE], [{ digest: named2.digest }, SHAPE], [{ digest: named2.digest, templates: null }, SHAPE],
                 [{ digest: named2.digest, templates: [] }, SHAPE], [{ digest: named2.digest, templates: 7 }, SHAPE]];
  const passed = wrong.filter(([d, why]) => answered({ call: "toXML", src: USE, differ: d }).thrown !== why);
  ok("RL-21", "a wrong digest and a wrong shape are thrown, each by its name",
     passed.length ? passed.length + " answered otherwise, the first " + JSON.stringify(passed[0][0]) + ": "
       + JSON.stringify(answered({ call: "toXML", src: USE, differ: passed[0][0] })).slice(0, 120) : null);

  /* the engine keeps nothing between two requests */
  const after = answered({ call: "toXML", src: USE }).ok;
  ok("RL-22", "what a request brought is gone by the next one",
     after !== G.toXML(USE, { templates: TPL.templates, ...repo }) ? "the next request read another store" : null);

  /* an edit on the plane behind the relay (EMS-004 ORD-0001): the page swaps
     its core's toAST and fromAST for the relay's, so each edit asks the engine
     once each way and writes the source the JS core writes */
  const PLANE = [
    ["[rwk][ctx]", "connect", { from: "n1", to: "n2", type: "nest" }], ["[ins][rwk]", "connect", { from: "n1", to: "n2", type: "chain" }],
    ["[rwk[ctx]]", "retype", { connector: 0, type: "item" }], ["[rwk[ctx][fmt]]", "move", { connector: 0, node: "n3" }],
    ["[rwk[ctx]]", "cut", { connector: 0 }], ["[rwk]", "place", { canonical: "ctx", parent: "n1" }],
    ["[rwk[ctx]]", "remove", { node: "n1", how: "lift" }], ["[rwk][fmt]", "reorder", { node: "n2", by: -1 }],
    ["[rwk]", "operand", { node: "n1", text: "the draft" }], ["[rwk][fmt]", "wrap", { nodes: ["n1", "n2"], kind: "block", name: "core" }],
    ["[rwk[ctx]]", "connect", { from: "n2", to: "n1", type: "nest" }]
  ];
  const asks = [];
  const relayed = TRANSPORT.relayCore(tables, q => { asks.push(q.call); return answered(q).ok; });
  const PAGE = { lang: "pt" }, JSO = { templates: TPL.templates, ...repo, lang: "pt" };
  const planeOff = PLANE.filter(([src, op, args]) => {
    asks.length = 0;
    const env = G.toAST(src, JSO);
    let r;
    try { r = editApply(JSON.parse(JSON.stringify(env)), op, args, { toAST: relayed.toAST, fromAST: relayed.fromAST, opts: PAGE }); }
    catch (e) { return true; }
    const j = editApply(JSON.parse(JSON.stringify(env)), op, args, { toAST: G.toAST, fromAST: G.fromAST, opts: JSO });
    const same = JSON.stringify([r.refused || null, r.src || null]) === JSON.stringify([j.refused || null, j.src || null]);
    const wanted = op === "connect" && args.from === "n2" ? 0 : 2;     /* a cycle is refused before the way back */
    return !same || asks.length !== wanted || asks.some(c => c !== "fromAST" && c !== "toAST");
  });
  ok("RL-24", "an edit on the plane behind the relay writes the source the JS writes, asking the engine for both ways — " + PLANE.length + " edits",
     planeOff.length ? planeOff.length + " differ, the first " + JSON.stringify(planeOff[0]) : null);

  /* what a PIN pins is the Rust's alone: held in rust/crates/glyph-protocol */
  const sent = [];
  const pinned = TRANSPORT.relayCore(tables, q => { sent.push(q); if (q.src === "[pin-ctx]") throw new Error("no such call"); return ["said"]; });
  const none = pinned.pins("[rev'a']"), quiet = sent.length;
  ok("RL-25", "the hover on a PIN asks the engine only of a source that writes one, and an engine with no such call answers none",
     none.length || quiet ? "asked of a source with no PIN" : pinned.pins("[pin-rev]")[0] !== "said" ? "the answer is lost"
       : pinned.pins("[pin-ctx]").length ? "the refusal is not read as none" : null);
  let times = 0;
  const known = TRANSPORT.relayCore(tables, () => { times++; return { REV: "whole" }; });
  const without = TRANSPORT.relayCore(tables, () => { throw new Error("no such call"); });
  ok("RL-26", "the definitions are asked once, and an engine with no such call gives none",
     known.defs().REV !== "whole" || known.defs().REV !== "whole" || times !== 1 ? "asked " + times + " times"
       : Object.keys(without.defs()).length ? "the refusal is not read as none" : null);
  return D.length;
}
const rRL = await runRelay();



console.log("\n=================================================");
console.log(" Positive     " + rP + "/" + POSITIVE.length);
console.log(" Incomplete   " + rI + "/" + INCOMPLETE.length);
console.log(" Invalid      " + rN + "/" + INVALID.length);
console.log(" Regressions  " + rR + "/" + REGRESSION.length);
console.log(" Long blocks  " + rL + "/" + LONG.length);
console.log(" Templates    " + rT + "/" + TEMPLATES.length);
console.log(" Inclusion    " + rTI + "/" + INCLUSION.length);
console.log(" Rules        " + rC + "/" + RULE_CASES.length);
console.log(" Constraints  " + rK + "/" + CONSTRAINTS.length);
console.log(" Guard        " + rG + "/" + POSITIVE_WITH_RULES.length);
console.log(" Placeholder  " + rPH + "/" + (PLACEHOLDER.length + 1));
console.log(" Part         " + rPA + "/" + (PART.length + 2));
console.log(" Composition  " + rX + "/17");
console.log(" .hgml burn   " + rH + "/15");
console.log(" fromXML      " + rF + "/26");
console.log(" reference    " + rD + "/12");
console.log(" round trip   " + rRT + "/7");
console.log(" ast schema   " + rSC + "/3");
console.log(" glyph-package" + String(rPK).padStart(4) + "/6");
console.log(" examples     " + rE + "/6");
console.log(" snapshot     " + rSN + "/4");
console.log(" app          " + String(rAP).padStart(4) + "/3");
console.log(" cli          " + String(rCL).padStart(4) + "/5");
console.log(" diag wording " + String(rDG).padStart(4) + "/3");
console.log(" spellings    " + String(rSP).padStart(4) + "/4");
console.log(" raw fence    " + String(rRW).padStart(4) + "/5");
console.log(" literal role " + String(rRO).padStart(4) + "/9");
console.log(" bindings     " + String(rBD).padStart(4) + "/12");
console.log(" graph        " + String(rGR).padStart(4) + "/8");
console.log(" plane        " + String(rPL).padStart(4) + "/8");
console.log(" ems surface  " + String(rSF).padStart(4) + "/6");
console.log(" shell        " + String(rSH).padStart(4) + "/12");
console.log(" edit         " + String(rED).padStart(4) + "/4");
console.log(" schema gate  " + String(rGT).padStart(4) + "/6");
console.log(" EMS.json     " + String(rEJ).padStart(4) + "/6");
console.log(" suggest      " + String(rSG).padStart(4) + "/4");
console.log(" aspas        " + String(rQT).padStart(4) + "/3");
console.log(" param template" + String(rTP).padStart(4) + "/4");
console.log(" imperativo   " + String(rIM).padStart(4) + "/10");
console.log(" mode words   " + String(rMO).padStart(4) + "/10");
console.log(" elo de cadeia" + String(rLK).padStart(4) + "/14");
console.log(" dois-pontos  " + String(rCO).padStart(4) + "/7");
console.log(" bundle ORD   " + String(rZP).padStart(4) + "/16");
console.log(" plugin bundle" + String(rPB).padStart(4) + "/6");
console.log(" PIN          " + String(rPN).padStart(4) + "/6");
console.log(" global store " + rGS + "/3");
console.log(" context      " + rCX + "/3");
console.log(" coverage     " + String(rOC).padStart(4) + "/" + ORACLE_COVERAGE.length);
console.log(" engine relay " + String(rRL).padStart(4) + "/24");
console.log("=================================================");

if (EXPORT_ORACLE) {
  /* one entry per distinct call, in the order first made */
  const seen = new Set(), trips = TRIPS.filter(t => {
    const k = JSON.stringify([t.fn, t.input === undefined ? t.src : t.input, t.opts || null]);
    if (seen.has(k)) return false;
    seen.add(k); return true;
  });
  const arg = process.argv[process.argv.indexOf("--export-oracle") + 1];
  const mods = (arg && arg.slice(0, 2) !== "--" ? path.resolve(arg) : path.resolve(__dirname, "../rust/target/oracle")) + "-modules";
  require("fs").writeFileSync(path.join(mods, "inverse.json"), JSON.stringify({ engine: G.VERSION, trips: trips }, null, 1) + "\n");
  console.log("  ! round trips written: " + trips.length + " calls to " + path.join(mods, "inverse.json"));

  /* glyph-protocol.js (EMS-001 ORD-0010): the calls over the case
     files, one request line and the line the JS answers; the names the
     tokens carry feed classify, suggest and elName, the logic blocks feed
     parseLogic, and each rule's expression expandExpr and freeVars */
  const PROTOCOL = await import("./glyph-protocol.js");
  const fsx = require("fs"), dir = mods.slice(0, -"-modules".length);
  const lines = [], had = new Set();
  const ask = q => {
    const line = typeof q === "string" ? q : JSON.stringify(q);
    if (had.has(line)) return null;
    had.add(line);
    const a = PROTOCOL.answer(line);
    lines.push({ q: line, a: a });
    return JSON.parse(a);
  };
  fsx.readdirSync(dir).filter(f => f.endsWith(".json")).sort().forEach(f => {
    const src = JSON.parse(fsx.readFileSync(path.join(dir, f), "utf8")).src;
    ask({ call: "tokenize", src: src });
    [undefined, "pt", "en"].forEach(lang => ask({ call: "parse", src: src, lang: lang }));
    ask({ call: "parse", src: src, session: false });
    ask({ call: "toAST", src: src, session: false, projection: "panel" });
    ask({ call: "toXML", src: src });
    ask({ call: "toXML", src: src, describe: true });
    ask({ call: "toAST", src: src });
    ask({ call: "toAST", src: src, projection: "panel" });
    ask({ call: "toAST", src: src, lang: "pt" });
    ask({ call: "toHGML", src: src });
    const xml = JSON.parse(PROTOCOL.answer(JSON.stringify({ call: "toXML", src: src }))).ok;
    if (typeof xml === "string") ask({ call: "fromXML", xml: xml });
    /* the way back the plane writes by (EMS-004 ORD-0001): the full envelope, and
       the panel one, which is refused by name */
    ["full", "panel"].forEach(projection => {
      const env = JSON.parse(PROTOCOL.answer(JSON.stringify({ call: "toAST", src: src, projection: projection }))).ok;
      if (env && typeof env === "object") ask({ call: "fromAST", ast: env });
    });
    G.tokenize(src).forEach(t => {
      if (t.k === "open" || t.k === "bareTag") {
        ask({ call: "suggest", name: t.v });
        ask({ call: "classify", name: t.v, session: false });
        ["pt", "en"].forEach(lang => {
          const c = ask({ call: "classify", name: t.v, lang: lang });
          if (c && c.ok) ask({ call: "elName", canonical: c.ok.canonical, tier: c.ok.tier, gloss: c.ok.gloss });
        });
      }
      if (t.k === "logic") {
        const lg = ask({ call: "parseLogic", name: t.v, body: t.body });
        ((lg && lg.ok && lg.ok.rules) || []).forEach(r => {
          [r.expr, r.source].forEach(raw => {
            if (typeof raw !== "string") return;
            ask({ call: "expandExpr", raw: raw });
            ask({ call: "freeVars", raw: raw });
          });
        });
      }
    });
  });
  /* the logic blocks and expressions logic.json records, for the Logic
     encoder the corpus alone reaches in nine blocks */
  const LOGIC = JSON.parse(fsx.readFileSync(path.join(mods, "logic.json"), "utf8"));
  LOGIC.parseLogic.forEach(([name, body]) => ask({ call: "parseLogic", name: name, body: body }));
  LOGIC.expandExpr.forEach(([raw]) => ask({ call: "expandExpr", raw: raw }));
  LOGIC.freeVars.forEach(([raw]) => ask({ call: "freeVars", raw: raw }));
  /* the lines that are not a call, and the fields that are not strings */
  ["", "nope", "null", "[]", "7", "{}", "{\"call\":\"zz\"}", "{\"call\":\"tokenize\"}", "{\"call\":\"toXML\",\"src\":7}",
   "{\"call\":\"classify\",\"name\":\"CX\",\"lang\":\"xx\"}", "{\"call\":\"elName\",\"canonical\":\"CRIT\"}",
   "{\"call\":\"parseLogic\",\"name\":\"a\",\"body\":\"x = 1\\ny > x\"}", "{\"call\":\"expandExpr\",\"raw\":\"a && !b || c >= 2\"}",
   "{\"call\":\"fromXML\",\"xml\":\"<glyph>\"}", "{\"call\":\"fromAST\"}", "{\"call\":\"fromAST\",\"ast\":\"[crit]\"}",
   "{\"call\":\"fromAST\",\"ast\":{\"type\":\"GlyphAST\",\"projection\":7}}", "{\"call\":\"fromAST\",\"ast\":{\"type\":\"Other\"}}", "{\"call\":\"suggest\",\"name\":\"crti\"}", "{\"call\":\"suggest\",\"name\":\"constructor\"}",
   "{\"call\":\"classify\",\"name\":\"toString\"}"].forEach(ask);
  /* the tables, and what a request brings over the engine's templates (EMS-002
     ORD-0032): one that is new, one that overrides, one named `templates`, keys the
     JS enumerates in another order, text past the BMP, a constraint, a parameter,
     and the definitions a user's storage can hold that are not one */
  ask({ call: "tables" });
  const carry = t => ({ digest: G.ck(JSON.stringify(t)), templates: t });
  const OVERS = [
    {}, { mine: { body: "[nt'mine']" } }, { germinate: { body: "[nt'the page']" } }, { templates: { body: "[nt'named templates']" } },
    { b: { body: "[nt'b']" }, 10: { body: "[nt'ten']" }, 2: { body: "[nt'two']" } }, { "ñ": { body: "[nt'ñandú 𝒳']" } },
    { held: { body: "[nt'a']", constraints: [{ forbid: "NT", why: "no notes" }] } }, { slot: { body: "[tgt[ph-x'the x']]" } },
    { x: 7 }, { x: null }, { x: {} }, { x: { body: 7 } }, { x: { body: true } }, { x: { body: {} } }, { x: { body: [] } },
    { x: { body: ["a"] } }, { x: [] }, { x: "s" }
  ];
  const OVER_SOURCES = ["[nt'nothing of it']", "[--mine][--germinate'a']", "[--templates]", "[--b][--10][--2]", "[--ñ]", "[--held]",
                        "[--slot`v`]", "[--slot]", "[--x]"];
  OVERS.forEach(t => OVER_SOURCES.forEach(src => {
    const differ = carry(t);
    ["parse", "toXML", "toAST", "toHGML"].forEach(call => ask({ call: call, src: src, differ: differ }));
    ask({ call: "toAST", src: src, differ: differ, projection: "panel", lang: "pt", session: false });
    ask({ call: "parse", src: src, differ: differ, lang: "pt", session: false });
  }));
  /* the digest the page names what it merged by, from the engine (EMS-004 ORD-0002) */
  OVERS.forEach(t => ask({ call: "ck", text: JSON.stringify(t) }));
  ["{\"call\":\"ck\"}", "{\"call\":\"ck\",\"text\":7}", "{\"call\":\"ck\",\"text\":\"ñandú 𝒳\"}"].forEach(ask);
  const OVER = carry(OVERS[1]);
  [{ call: "tables", differ: OVER }, { call: "classify", name: "crit", differ: OVER }, { call: "zz", differ: OVER },
   { call: "zz", differ: 7 }, { call: "toXML", src: "[--mine]", differ: { digest: "0", templates: OVERS[1] } },
   { call: "tables", differ: { digest: "0", templates: OVERS[1] } }]
    .concat([null, 7, "s", true, [], {}, { digest: 7, templates: OVERS[1] }, { digest: OVER.digest }, { templates: OVERS[1] },
             { digest: OVER.digest, templates: null }, { digest: OVER.digest, templates: [] }, { digest: OVER.digest, templates: 7 },
             { digest: OVER.digest, templates: "s" }].map(d => ({ call: "toXML", src: "[--mine]", differ: d })))
    .forEach(ask);
  fsx.writeFileSync(path.join(mods, "protocol.json"), JSON.stringify({ engine: G.VERSION, lines: lines }, null, 1) + "\n");
  console.log("  ! protocol written: " + lines.length + " requests to " + path.join(mods, "protocol.json"));

  /* glyph-cli.js (EMS-001 ORD-0012): what the command line answers, run in
     this process over a folder of its own — argv, the working directory and
     SOURCE_DATE_EPOCH set, console and exit caught. A case is a folder and
     the runs made in it, in order; each run keeps stdout, stderr and the exit
     code, and the case keeps every file the folder holds at its end. Where
     stderr carries a message the filesystem wrote, `loose` says so: the port
     answers the same exit and stdout, in its own words there. */
  const CLI = await import("./glyph-cli.js");
  const util = require("util"), os = require("os");
  const root = fsx.mkdtempSync(path.join(os.tmpdir(), "glyph-cli-oracle-"));
  const here = process.cwd(), keep = { argv: process.argv, exit: process.exit, log: console.log, error: console.error };
  const EXIT = {};
  const run1 = (args, env) => {
    const out = [], err = [];
    let exit = 0, thrown = null;
    process.argv = [keep.argv[0], "glyph-cli.js"].concat(args);
    console.log = (...a) => out.push(util.format(...a) + "\n");
    console.error = (...a) => err.push(util.format(...a) + "\n");
    process.exit = code => { exit = code; throw EXIT; };
    const had = process.env.SOURCE_DATE_EPOCH;
    if (env && env.SOURCE_DATE_EPOCH) process.env.SOURCE_DATE_EPOCH = env.SOURCE_DATE_EPOCH;
    else delete process.env.SOURCE_DATE_EPOCH;
    try { CLI.main(); }
    catch (e) { if (e !== EXIT) { exit = 1; thrown = String(e && e.message); } }
    finally {
      Object.assign(console, { log: keep.log, error: keep.error });
      process.argv = keep.argv; process.exit = keep.exit;
      if (had === undefined) delete process.env.SOURCE_DATE_EPOCH; else process.env.SOURCE_DATE_EPOCH = had;
    }
    /* the folder is made fresh each export; where a message names it, it
       reads <root>, so the file digests the same at the same commit */
    const unroot = t => t.split(root).join("<root>");
    return { args: args, env: env || {}, stdout: unroot(out.join("")), stderr: unroot(err.join("")), exit: exit, thrown: thrown };
  };
  const tree = (dir, rel) => fsx.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name < b.name ? -1 : 1)
    .flatMap(e => e.isDirectory() ? [{ path: rel + e.name + "/", dir: true }].concat(tree(path.join(dir, e.name), rel + e.name + "/"))
      : [{ path: rel + e.name, b64: fsx.readFileSync(path.join(dir, e.name)).toString("base64") }]);
  const cases = [];
  const kase = (fixture, runs, loose) => {
    const dir = path.join(root, String(cases.length));
    fsx.mkdirSync(dir);
    (fixture.dirs || []).forEach(d => fsx.mkdirSync(path.join(dir, d), { recursive: true }));
    Object.keys(fixture.files || {}).forEach(f => fsx.writeFileSync(path.join(dir, f), fixture.files[f]));
    process.chdir(dir);
    try { cases.push({ fixture: fixture, loose: !!loose, runs: runs.map(r => run1(r.args || r, r.env)), after: tree(dir, "") }); }
    finally { process.chdir(here); }
  };
  /* every declared source, through --file, in every mode that reads one */
  fsx.readdirSync(dir).filter(f => f.endsWith(".json")).sort().forEach(f => {
    const src = JSON.parse(fsx.readFileSync(path.join(dir, f), "utf8")).src;
    kase({ files: { "src.pgml": src, "src.xml": G.toXML(src) } }, [["--file", "src.pgml"], ["--file", "src.pgml", "--ast"],
      ["--file", "src.pgml", "--diag"], ["--file", "src.pgml", "--hgml"], ["--file", "src.xml", "--from-xml"]]);
  });
  /* every name of the composition table, and names it does not hold */
  const EXP = require("../.guidelines/.sources/expansions.json");
  kase({}, Object.keys(EXP.commands || EXP).concat(["zzz", "crit", "[crit']", " ctx "]).map(n => [n, "--expand"]));
  /* the source on argv, the forms of --file, the refusals */
  kase({ files: { "x.pgml": "[nt'on disk']", "bom.pgml": "﻿[crit'x']", "src.pgml": "[crit'the parser']" } }, [
    ["[crit'x']"], ["[crit'x']", "--ast"], ["[nt'a']", "[nt'b']", "--xml"], ["--diag", "[mand'x'][opt'x']"],
    ["--hgml", "[crit[ctx]]"], ["[crit'x']", "--foo"], ["--from-xml", G.toXML("[crit'x']")],
    [], ["--file"], ["--file="], ["--file", "src.pgml", "[crit]"], ["x.pgml"], ["y.pgml"], ["dir/z.md"],
    ["--file", "bom.pgml"], ["-f", "src.pgml", "--diag"], ["--file=src.pgml", "--hgml"], ["--xml", "--ast", "[crit'x']"]]);
  kase({}, [["--file", "missing.pgml"]], true);
  /* --bundle, with the moment fixed; flat, then a series */
  const E = { SOURCE_DATE_EPOCH: String(Date.UTC(2026, 8, 26, 1, 30, 0) / 1000) };
  const b = (args, env) => ({ args: args, env: env === undefined ? E : env });
  kase({ files: { "src.pgml": "[in[tgt`acentuação e c-cedilha: fichação`]]", "ORD-2026-08-30-01.pgml": "[nt'datada']" } },
    [b(["--file", "src.pgml", "--bundle"]), b(["--file", "src.pgml", "--bundle", "--out", "."]),
     b(["[mand'x'][opt'x']", "--bundle"]), b(["--bundle", "--out", "./", "--file", "src.pgml"]),
     b(["--file", "src.pgml", "--bundle", "--zip"])]);
  kase({ dirs: ["out", "EMS-001/ORD-2026-08-30-01", "EMS-002"],
         files: { "src.pgml": "[crit'the parser'][logic-risk[x = 2][/logic]", "EMS-001/EMS-001.pgml": "[nt'a spec']", "EMS-001/ORD-0007.pgml": "[nt'draft']" } },
    [b(["--file", "src.pgml", "--bundle", "--out", "EMS-001"]), b(["--file", "src.pgml", "--bundle", "--out", "EMS-001/"]),
     b(["--file", "src.pgml", "--bundle", "--out", "EMS-002"]), b(["[crit'x']", "--bundle", "--out", "out"]),
     b(["--file", "src.pgml", "--bundle", "--out", "out/../EMS-001"]),
     /* EMS-002 ORD-0009: the zip of a series ORD, beside its folder, only when asked */
     b(["--file", "src.pgml", "--bundle", "--out", "EMS-002", "--zip"]), b(["--zip", "--file", "src.pgml", "--bundle", "--out", "EMS-002"])]);
  kase({ files: { "src.pgml": "[crit'x']" } }, [b(["--file", "src.pgml", "--bundle", "--out", "nowhere"])], true);
  /* EMS-002 ORD-0038 and ORD-0039: a series that holds an EMS.json carries it,
     and one under another engine or out of the schema is refused, by name */
  const ems = (id, over) => JSON.stringify(Object.assign({ id: id, title: "a probe", state: "open", xsd: [{ kind: "block", name: "ORD-####-…" }],
    engine: G.VERSION, conventions: [], rules: [], exceptions: [], pins: [], traffic: {}, invoke: { skills: [], actions: [] } }, over), null, 2) + "\n";
  kase({ dirs: ["EMS-005", "EMS-006", "EMS-007"],
         files: { "src.pgml": "[block'ORD-0001-probe'[crit'the parser']]", "EMS-005/EMS.json": ems("EMS-005"),
                  "EMS-006/EMS.json": ems("EMS-006", { engine: "0.0.0.01" }), "EMS-007/EMS.json": ems("EMS-007", { pins: {}, colour: 1 }) } },
    [b(["--file", "src.pgml", "--bundle", "--out", "EMS-005"]), b(["--file", "src.pgml", "--bundle", "--out", "EMS-005", "--zip"]),
     b(["--file", "src.pgml", "--bundle", "--out", "EMS-006"]), b(["--file", "src.pgml", "--bundle", "--out", "EMS-007"])]);
  fsx.rmSync(root, { recursive: true, force: true });
  fsx.writeFileSync(path.join(mods, "cli.json"), JSON.stringify({ engine: G.VERSION, cases: cases }, null, 1) + "\n");
  console.log("  ! command line written: " + cases.reduce((n, c) => n + c.runs.length, 0) + " runs in " + cases.length + " folders to " + path.join(mods, "cli.json"));
}

if (failures.length) {
  console.error("\nFAILED: " + failures.join(", "));
  process.exit(1);
}
console.log("\nAll green.");
