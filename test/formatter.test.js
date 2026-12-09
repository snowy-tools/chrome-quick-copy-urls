import assert from "node:assert/strict";
import test from "node:test";

import { formatUrlList } from "../src/shared/formatter.js";
import { sortLines } from "../src/shared/sorter.js";
import { buildFilteredMessage, buildFormattedMessage } from "../src/shared/messages.js";

test("CSV and TSV escape delimiters and quotes", () => {
	const tabs = [
		{ title: 'Alpha, "Beta"', url: "https://example.com/a,b" },
		{ title: "Line\nbreak", url: "https://example.com/line\tbreak" },
	];

	assert.equal(
		formatUrlList(tabs, "csv"),
		'"Alpha, ""Beta""","https://example.com/a,b"\n"Line\nbreak",https://example.com/line\tbreak\n',
	);
	assert.equal(
		formatUrlList(tabs, "tsv"),
		'"Alpha, ""Beta"""\thttps://example.com/a,b\n"Line\nbreak"\t"https://example.com/line\tbreak"\n',
	);
});

test("JSON format uses an empty array for no tabs", () => {
	assert.equal(formatUrlList([], "json"), "[]\n");
	assert.equal(
		formatUrlList([{ title: "Example", url: "https://example.com" }], "json"),
		'[\n\t{"title":"Example","url":"https://example.com"}\n]\n',
	);
});

test("Markdown and HTML formats provide fallback titles", () => {
	const tabs = [{ title: "", url: "https://example.com" }];

	assert.equal(formatUrlList(tabs, "markdown-link"), "[Untitled](https://example.com)\n");
	assert.equal(formatUrlList(tabs, "html-link"), '<a href="https://example.com">Untitled</a>\n');
});

test("unsupported format falls back to one URL per line", () => {
	assert.equal(
		formatUrlList([{ title: "Example", url: "https://example.com" }], "unknown"),
		"https://example.com\n",
	);
});

test("title whitespace modes preserve, replace, or escape control characters", () => {
	const tabs = [{ title: "Alpha\tBeta\r\nGamma", url: "https://example.com" }];

	assert.equal(formatUrlList(tabs, "csv", "preserve"), '"Alpha\tBeta\r\nGamma",https://example.com\n');
	assert.equal(formatUrlList(tabs, "csv", "replace"), "Alpha Beta Gamma,https://example.com\n");
	assert.equal(formatUrlList(tabs, "csv", "escape"), "Alpha\\tBeta\\r\\nGamma,https://example.com\n");
});

test("sortLines supports alphabetic and natural ordering", () => {
	const lines = ["item10", "Item2", "item1"];

	assert.deepEqual(sortLines(lines), ["Item2", "item1", "item10"]);
	assert.deepEqual(sortLines(lines, "natural"), ["item1", "Item2", "item10"]);
});

test("status messages distinguish filtering from formatting", () => {
	assert.equal(buildFilteredMessage(3), "Filtered 3 URLs.");
	assert.equal(buildFormattedMessage(3), "Formatted for 3 URLs.");
});
