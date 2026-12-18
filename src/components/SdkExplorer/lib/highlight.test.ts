import { describe, expect, it } from "vitest";
import { buildArgs, exampleValues } from "./args";
import { catalogs } from "./catalog";
import { snippet } from "./codegen";
import { tokenize, type TokenKind } from "./highlight";

// Every snippet the explorer can print with its example values.
function allSnippets(): string[] {
  const snippets: string[] = [];

  for (const resources of Object.values(catalogs)) {
    for (const resource of resources) {
      for (const method of resource.methods) {
        try {
          snippets.push(snippet(resource, method.name, buildArgs(method, exampleValues(method))).code);
        } catch {
          // Some calls need an input the examples can't supply, like a library entry id.
        }
      }
    }
  }

  return snippets;
}

function kindsOf(code: string): [string, TokenKind][] {
  return tokenize(code)
    .filter((token) => token.kind !== "plain")
    .map((token) => [token.text, token.kind]);
}

describe("tokenize", () => {
  it("keeps every character of every snippet, in order", () => {
    const snippets = allSnippets();
    expect(snippets.length).toBeGreaterThan(50);

    for (const code of snippets) {
      expect(tokenize(code).map((token) => token.text).join("")).toBe(code);
    }
  });

  it("colors every word in every snippet", () => {
    for (const code of allSnippets()) {
      const unknown = tokenize(code).filter((token) => token.kind === "plain" && token.text.trim() !== "");
      expect(unknown).toEqual([]);
    }
  });

  it("reads the client setup", () => {
    const code = [
      'import { HardcoverClient } from "@hardcover/sdk";',
      "",
      "// A personal access token.",
      "const hc = new HardcoverClient({ token: process.env.HARDCOVER_TOKEN });",
    ].join("\n");

    expect(kindsOf(code)).toEqual([
      ["import", "keyword"],
      ["{", "punctuation"],
      ["HardcoverClient", "type"],
      ["}", "punctuation"],
      ["from", "keyword"],
      ['"@hardcover/sdk"', "string"],
      [";", "punctuation"],
      ["// A personal access token.", "comment"],
      ["const", "keyword"],
      ["hc", "constant"],
      ["=", "operator"],
      ["new", "keyword"],
      ["HardcoverClient", "function"],
      ["(", "punctuation"],
      ["{", "punctuation"],
      ["token", "key"],
      [":", "punctuation"],
      ["process", "variable"],
      [".", "operator"],
      ["env", "property"],
      [".", "operator"],
      ["HARDCOVER_TOKEN", "constant"],
      ["}", "punctuation"],
      [")", "punctuation"],
      [";", "punctuation"],
    ]);
  });

  it("reads calls, enum members and literals", () => {
    const code = 'const result = await hc.library.add(42, { status: UserBookStatus.WantToRead, rating: 4.5, note: "it\'s \\"good\\"" });';

    expect(kindsOf(code)).toEqual(
      expect.arrayContaining([
        ["await", "keyword"],
        ["library", "property"],
        ["add", "function"],
        ["42", "number"],
        ["status", "key"],
        ["UserBookStatus", "type"],
        ["WantToRead", "member"],
        ["4.5", "number"],
        ['"it\'s \\"good\\""', "string"],
      ]),
    );
  });
});
