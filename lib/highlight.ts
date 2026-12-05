/**
 * A deliberately tiny TypeScript-ish highlighter.
 *
 * It only needs to handle the source strings this site generates itself
 * (single-line strings, line comments, objects, arrays), so ~60 lines of
 * regex beats shipping a full grammar to the browser.
 */

export type TokenType =
  | "comment"
  | "string"
  | "number"
  | "keyword"
  | "constant"
  | "property"
  | "function"
  | "type"
  | "punct"
  | "plain";

export type Token = { type: TokenType; value: string; href?: string };

const KEYWORDS = new Set([
  "const", "let", "var", "export", "import", "from", "type", "interface",
  "as", "satisfies", "return", "function", "new", "readonly", "extends",
  "keyof", "typeof", "default", "if", "else",
]);
/** for ```rust blocks in posts */
const RUST_KEYWORDS = new Set([
  "fn", "pub", "let", "mut", "impl", "struct", "enum", "trait", "type", "use", "mod", "crate",
  "self", "Self", "super", "unsafe", "static", "const", "for", "in", "while", "loop", "match",
  "if", "else", "return", "as", "where", "move", "ref", "dyn", "async", "await", "extern",
]);
/** for ```cpp blocks in posts */
const CPP_KEYWORDS = new Set([
  "auto", "bool", "break", "case", "class", "const", "constexpr", "continue", "default", "delete",
  "do", "else", "enum", "for", "if", "inline", "namespace", "new", "private", "protected", "public",
  "return", "static", "struct", "switch", "template", "this", "typename", "using", "virtual", "void", "while",
]);
const CONSTANTS = new Set(["true", "false", "null", "undefined", "None", "Some", "Ok", "Err", "nullptr", "nullopt"]);
const BUILTIN_TYPES = new Set(["string", "number", "boolean", "Record", "Array"]);

const RULES: [kind: "comment" | "string" | "number" | "ident" | "space" | "punct", re: RegExp][] = [
  ["comment", /\/\/.*/y],
  ["string", /"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`/y],
  ["number", /\d[\d_]*(?:\.\d+)?/y],
  ["ident", /[A-Za-z_$][\w$]*/y],
  ["space", /\s+/y],
  ["punct", /[^\sA-Za-z0-9_$"'`]/y],
];

const LINK_RE = /^(https?:\/\/|mailto:)/;

function tokenizeLine(line: string, keywords: Set<string> = KEYWORDS): Token[] {
  const tokens: Token[] = [];
  let i = 0;

  while (i < line.length) {
    let matched = false;

    for (const [kind, re] of RULES) {
      re.lastIndex = i;
      const m = re.exec(line);
      if (!m) continue;

      const value = m[0];
      const rest = line.slice(i + value.length);
      let type: TokenType;

      switch (kind) {
        case "ident":
          // `from: "2025-10"` is a key, not the keyword
          // (but not a rust path: `libc::prctl`)
          if (/^\s*\??:(?!:)/.test(rest)) type = "property";
          else if (keywords.has(value)) type = "keyword";
          else if (CONSTANTS.has(value)) type = "constant";
          else if (/^\s*\(/.test(rest)) type = "function";
          else if (BUILTIN_TYPES.has(value) || /^[A-Z]/.test(value)) type = "type";
          else type = "plain";
          break;
        case "space":
          type = "plain";
          break;
        default:
          type = kind;
      }

      const token: Token = { type, value };
      if (type === "string") {
        const inner = value.slice(1, -1);
        if (LINK_RE.test(inner)) token.href = inner;
      }

      // merge adjacent plain/punct runs to keep the DOM small
      const prev = tokens[tokens.length - 1];
      if (prev && prev.type === type && (type === "plain" || type === "punct")) {
        prev.value += value;
      } else {
        tokens.push(token);
      }

      i += value.length;
      matched = true;
      break;
    }

    if (!matched) {
      tokens.push({ type: "plain", value: line[i] });
      i += 1;
    }
  }

  return tokens;
}

/** `Field: value` + `# comment` — enough for security.txt */
function tokenizeTxtLine(line: string): Token[] {
  if (line.startsWith("#")) return [{ type: "comment", value: line }];
  const m = line.match(/^([A-Za-z-]+)(:\s*)(.*)$/);
  if (!m) return line ? [{ type: "plain", value: line }] : [];
  const value: Token = { type: "string", value: m[3] };
  if (LINK_RE.test(m[3])) value.href = m[3];
  return [{ type: "property", value: m[1] }, { type: "punct", value: m[2] }, value];
}

export function highlight(source: string, lang: "ts" | "txt" | "rust" | "cpp" = "ts"): Token[][] {
  if (lang === "txt") return source.split("\n").map(tokenizeTxtLine);
  const kw = lang === "rust" ? RUST_KEYWORDS : lang === "cpp" ? CPP_KEYWORDS : KEYWORDS;
  return source.split("\n").map((l) => tokenizeLine(l, kw));
}
