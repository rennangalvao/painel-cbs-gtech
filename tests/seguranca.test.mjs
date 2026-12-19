import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";

test("o CSP libera exatamente o script embutido do Layout", () => {
	const layout = readFileSync(new URL("../src/layouts/Layout.astro", import.meta.url), "utf8");
	const embutidos = [...layout.matchAll(/<script is:inline>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
	assert.equal(embutidos.length, 1);
	const hash = createHash("sha256").update(embutidos[0]).digest("base64");
	assert.ok(readFileSync(new URL("../public/_headers", import.meta.url), "utf8").includes(`'sha256-${hash}'`));
});
