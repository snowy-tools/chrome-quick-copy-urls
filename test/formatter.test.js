import assert from "node:assert/strict";
import test from "node:test";

import { formatUrlList } from "../src/shared/formatter.js";
import { sortLines, sortTabs } from "../src/shared/sorter.js";
import { buildFilteredMessage, buildFormattedMessage } from "../src/shared/messages.js";

test("CSV and TSV escape delimiters and quotes", () => {
	const tabs = [
		{ title: 'Alpha, "Beta"', url: "https://example.com/a,b" },
		{ title: "Line\nbreak", url: "https://example.com/line\tbreak" },
	];

	assert.equal(
		formatUrlList(tabs, "csv", "preserve"),
		'"Alpha, ""Beta""","https://example.com/a,b"\n"Line\nbreak",https://example.com/line\tbreak\n',
	);
	assert.equal(
		formatUrlList(tabs, "tsv", "preserve"),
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
	assert.equal(formatUrlList(tabs, "csv", "replace-with-space"), "Alpha Beta Gamma,https://example.com\n");
	assert.equal(formatUrlList(tabs, "csv", "escape-with-backslashes"), "Alpha\\tBeta\\r\\nGamma,https://example.com\n");
});

test("sortLines supports alphabetic and natural ordering", () => {
	const lines = ["item10", "Item2", "item1"];

	assert.deepEqual(sortLines(lines), lines);
	assert.deepEqual(sortLines(lines, "alphabetic"), ["Item2", "item1", "item10"]);
	assert.deepEqual(sortLines(lines, "natural"), ["item1", "Item2", "item10"]);
});

test("sortTabs sorts tab records by format-specific display values", () => {
	const tabs = [
		{ title: "Item 10", url: "https://example.com/10" },
		{ title: "Item 2", url: "https://example.com/2" },
		{ title: "Item 1", url: "https://example.com/1" },
	];

	assert.deepEqual(
		sortTabs(tabs, "natural", "csv").map(tab => tab.title),
		["Item 1", "Item 2", "Item 10"],
	);
	assert.deepEqual(
		sortTabs(tabs, "natural", "url").map(tab => tab.url),
		["https://example.com/1", "https://example.com/2", "https://example.com/10"],
	);
});

test("sort modes include none without changing tab record order", () => {
	const tabs = [
		{ title: "Third", url: "https://example.com/3" },
		{ title: "First", url: "https://example.com/1" },
		{ title: "Second", url: "https://example.com/2" },
	];

	assert.deepEqual(sortTabs(tabs, "none"), tabs);
	assert.notEqual(sortTabs(tabs, "none"), tabs);
});

test("status messages distinguish filtering from formatting", () => {
	assert.equal(buildFilteredMessage(3), "Filtered 3 URLs.");
	assert.equal(buildFormattedMessage(3), "Formatted for 3 URLs.");
});
