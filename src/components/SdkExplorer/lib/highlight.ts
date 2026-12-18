// Splits the explorer's generated TypeScript into tokens for coloring.
//
// The snippets come only from codegen.ts, so this covers what it prints
// (imports, consts, calls, literals, line comments) rather than all of
// TypeScript. That keeps a full highlighter out of the browser bundle.

export type TokenKind =
  | "keyword"
  | "string"
  | "number"
  | "comment"
  | "function"
  | "constant"
  | "type"
  | "property"
  | "member"
  | "key"
  | "variable"
  | "operator"
  | "punctuation"
  | "plain";

export interface Token {
  kind: TokenKind;
  text: string;
}

const KEYWORDS = new Set(["import", "from", "const", "await", "new", "true", "false", "null", "undefined"]);

const RULES: [TokenKind | "word", RegExp][] = [
  ["comment", /^\/\/[^\n]*/],
  ["string", /^"(?:[^"\\\n]|\\.)*"/],
  ["number", /^-?\d+(?:\.\d+)?/],
  ["word", /^[A-Za-z_$][\w$]*/],
  ["plain", /^\s+/],
  ["punctuation", /^[^\sA-Za-z_$\d"]/],
];

export function tokenize(code: string): Token[] {
  const tokens: Token[] = [];
  let rest = code;

  while (rest.length > 0) {
    let matched = false;

    for (const [kind, pattern] of RULES) {
      const match = pattern.exec(rest);
      if (!match) continue;

      const text = match[0];
      rest = rest.slice(text.length);
      tokens.push({ kind: kindOf(kind, text, tokens, rest), text });
      matched = true;
      break;
    }

    // Anything the rules miss stays uncolored rather than lost.
    if (!matched) {
      tokens.push({ kind: "plain", text: rest[0]! });
      rest = rest.slice(1);
    }
  }

  return tokens;
}

function kindOf(rule: TokenKind | "word", text: string, before: Token[], after: string): TokenKind {
  if (rule === "word") return wordKind(text, before, after);
  if (rule === "punctuation" && (text === "." || text === "=")) return "operator";
  return rule;
}

// A word's role comes from its neighbours: what it follows and what comes next.
function wordKind(word: string, before: Token[], after: string): TokenKind {
  if (KEYWORDS.has(word)) return "keyword";

  const next = after.trimStart()[0];
  const previous = lastSolid(before);

  if (next === "(") return "function";
  if (previous?.text === "const") return "constant";

  if (previous?.text === ".") {
    if (/^[A-Z][A-Z\d_]*$/.test(word)) return "constant";
    if (before.at(-2)?.kind === "type") return "member";
    return "property";
  }

  if (next === ":") return "key";
  if (/^[A-Z]/.test(word)) return "type";
  return "variable";
}

function lastSolid(tokens: Token[]): Token | undefined {
  for (let i = tokens.length - 1; i >= 0; i--) {
    if (tokens[i]!.kind !== "plain") return tokens[i];
  }
  return undefined;
}
