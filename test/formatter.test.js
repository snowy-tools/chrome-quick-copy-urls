import assert from "node:assert/strict";
import test from "node:test";

import { countFormattedRecords, countTextLines, formatUrlList, isEmptyCopyTarget, normalizeLineBreaksToLf } from "../src/shared/formatter.js";
import { sortLines, sortTabs } from "../src/shared/sorter.js";
import { buildCopiedMessage, buildCopiedLinesMessage, buildEditedLinesMessage, buildFilteredMessage, buildFormattedMessage } from "../src/shared/messages.js";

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

test("formula mitigation prefixes leading formula characters in CSV and TSV", () => {
	const tabs = [
		{ title: "=SUM(1,1)", url: "=https://example.com/1" },
		{ title: "+SUM(1,1)", url: "+https://example.com/1" },
		{ title: "-SUM(1,1)", url: "-https://example.com/1" },
		{ title: "@SUM(1,1)", url: "@https://example.com/1" },
		{ title: "\tTitle", url: "\thttps://example.com/1" },
		{ title: "\rTitle", url: "\rhttps://example.com/1" },
		{ title: "Example title", url: "https://example.com/1" },
	];

	assert.equal(
		formatUrlList(tabs, "csv", true),
		"\"'=SUM(1,1)\",'=https://example.com/1\n\"'+SUM(1,1)\",'+https://example.com/1\n\"'-SUM(1,1)\",'-https://example.com/1\n\"'@SUM(1,1)\",'@https://example.com/1\n'\tTitle,'\thttps://example.com/1\n\"'\rTitle\",\"'\rhttps://example.com/1\"\nExample title,https://example.com/1\n",
	);
	assert.equal(
		formatUrlList(tabs, "tsv", true),
		"'=SUM(1,1)\t'=https://example.com/1\n'+SUM(1,1)\t'+https://example.com/1\n'-SUM(1,1)\t'-https://example.com/1\n'@SUM(1,1)\t'@https://example.com/1\n\"'\tTitle\"\t\"'\thttps://example.com/1\"\n\"'\rTitle\"\t\"'\rhttps://example.com/1\"\nExample title\thttps://example.com/1\n",
	);
});

test("formula mitigation is not applied outside CSV and TSV", () => {
	assert.equal(
		formatUrlList([{ title: "=SUM(1,1)", url: "=https://example.com/1" }], "markdown-link", true),
		"[=SUM(1,1)](=https://example.com/1)\n",
	);
});

test("JSON format uses an empty array for no tabs", () => {
	assert.equal(formatUrlList([], "json"), "[]\n");
	assert.equal(
		formatUrlList([{ title: "Example", url: "https://example.com" }], "json"),
		'[\n  {\n    "title": "Example",\n    "url": "https://example.com"\n  }\n]\n',
	);
});

test("JSON format indents each record and escapes string characters", () => {
	assert.equal(
		formatUrlList([
			{ title: "Line\nbreak", url: "https://example.com/a\"b\\c" },
			{ title: "Surrogate \uD800", url: "https://example.com" },
		], "json"),
		'[\n  {\n    "title": "Line\\nbreak",\n    "url": "https://example.com/a\\"b\\\\c"\n  },\n  {\n    "title": "Surrogate \\ud800",\n    "url": "https://example.com"\n  }\n]\n',
	);
});

test("Markdown and HTML formats provide fallback titles", () => {
	const tabs = [{ title: "", url: "https://example.com" }];

	assert.equal(formatUrlList(tabs, "markdown-link"), "[Untitled](https://example.com)\n");
	assert.equal(formatUrlList(tabs, "markdown-list"), "- [Untitled](https://example.com)\n");
	assert.equal(formatUrlList(tabs, "markdown-table"), "| title | url |\n| --- | --- |\n| Untitled | https://example.com |\n");
	assert.equal(formatUrlList(tabs, "html-link"), '<a href="https://example.com">Untitled</a>\n');
	assert.equal(formatUrlList(tabs, "html-list"), "<ul>\n\t<li><a href=\"https://example.com\">Untitled</a></li>\n</ul>\n");
});

test("additional Markdown and HTML formats define zero-record output", () => {
	assert.equal(formatUrlList([], "markdown-link"), "");
	assert.equal(formatUrlList([], "markdown-list"), "");
	assert.equal(formatUrlList([], "markdown-table"), "| title | url |\n| --- | --- |\n");
	assert.equal(formatUrlList([], "html-link"), "");
	assert.equal(formatUrlList([], "html-list"), "<ul>\n</ul>\n");
});

test("Markdown formats escape title and URL special characters", () => {
	const tabs = [{
		title: String.raw`Alpha [Beta] \ Gamma & <tag>`,
		url: "https://example.com/a (b)\\c|d",
	}];

	assert.equal(
		formatUrlList(tabs, "markdown-link"),
		"[Alpha &#91;Beta&#93; &#92; Gamma & &#60;tag&#62;](https://example.com/a&#32;(b)&#92;c|d)\n",
	);
	assert.equal(
		formatUrlList(tabs, "markdown-table"),
		"| title | url |\n| --- | --- |\n| Alpha &#91;Beta&#93; &#92; Gamma & &#60;tag&#62; | https://example.com/a&#32;(b)&#92;c&#124;d |\n",
	);
});

test("Markdown formats encode entity-shaped sequences and unmatched parentheses", () => {
	const tabs = [
		{ title: "AT&amp;T and Q&A", url: "https://example.com/?a=&lt;b" },
		{ title: "A)b", url: "https://example.com/a)b" },
	];

	assert.equal(
		formatUrlList(tabs, "markdown-link"),
		"[AT&#38;amp;T and Q&A](https://example.com/?a=&#38;lt;b)\n[A)b](https://example.com/a&#41;b)\n",
	);
});

test("Markdown title escaping leaves non-structural punctuation unchanged", () => {
	const tabs = [{ title: "Alpha.Beta#Gamma+Delta!", url: "https://example.com" }];

	assert.equal(
		formatUrlList(tabs, "markdown-link"),
		"[Alpha.Beta#Gamma+Delta!](https://example.com)\n",
	);
});

test("Markdown underscore escaping is consistent in links and table cells", () => {
	const tabs = [{ title: "Alpha_beta_Gamma", url: "https://example.com" }];

	assert.equal(
		formatUrlList(tabs, "markdown-link"),
		"[Alpha&#95;beta&#95;Gamma](https://example.com)\n",
	);
	assert.equal(
		formatUrlList(tabs, "markdown-list"),
		"- [Alpha&#95;beta&#95;Gamma](https://example.com)\n",
	);
	assert.equal(
		formatUrlList(tabs, "markdown-table"),
		"| title | url |\n| --- | --- |\n| Alpha&#95;beta&#95;Gamma | https://example.com |\n",
	);
});

test("HTML formats escape HTML-sensitive title and URL characters", () => {
	const tabs = [{
		title: `Alpha & <Beta> "Gamma" 'Delta'`,
		url: `https://example.com/?a=1&b=<two>"three"'four'`,
	}];

	assert.equal(
		formatUrlList(tabs, "html-link"),
		'<a href="https://example.com/?a=1&amp;b=&lt;two&gt;&quot;three&quot;\'four\'">Alpha &amp; &lt;Beta&gt; "Gamma" \'Delta\'</a>\n',
	);
});

test("HTML formats encode URL controls and title line breaks", () => {
	const tabs = [{
		title: "Alpha\r\nBeta",
		url: "https://example.com/\u0000A\u001fB\u007fC\r\nD",
	}];

	assert.equal(
		formatUrlList(tabs, "html-link"),
		'<a href="https://example.com/&#0;A&#31;B&#127;C&#13;&#10;D">Alpha&#13;&#10;Beta</a>\n',
	);
	assert.equal(
		formatUrlList(tabs, "html-list"),
		"<ul>\n\t<li><a href=\"https://example.com/&#0;A&#31;B&#127;C&#13;&#10;D\">Alpha&#13;&#10;Beta</a></li>\n</ul>\n",
	);
});

test("Markdown table escapes cell delimiters and line breaks", () => {
	const tabs = [{ title: "Alpha|Beta\r\nGamma", url: "https://example.com/row" }];

	assert.equal(
		formatUrlList(tabs, "markdown-table"),
		"| title | url |\n| --- | --- |\n| Alpha&#124;Beta&#13;&#10;Gamma | https://example.com/row |\n",
	);
});

test("clipboard input normalizes every line break to LF", () => {
	assert.equal(
		normalizeLineBreaksToLf("Alpha\r\nBeta\rGamma\nDelta"),
		"Alpha\nBeta\nGamma\nDelta",
	);
});

test("clipboard line break normalization is consistent across output formats", () => {
	const formats = [
		"url",
		"title-url",
		"json",
		"csv",
		"tsv",
		"markdown-link",
		"markdown-list",
		"markdown-table",
		"html-link",
		"html-list",
	];
	const tabs = [{ title: "Alpha\r\nBeta", url: "https://example.com/a\r\nb" }];

	for (const format of formats) {
		const text = formatUrlList(tabs, format);
		const normalized = normalizeLineBreaksToLf(text);
		assert.equal(/\r/.test(normalized), false);
		assert.equal(normalized.replace(/\n/g, ""), text.replace(/\r\n|\r|\n/g, ""));
	}
});

test("empty copy target uses actual target string", () => {
	assert.equal(isEmptyCopyTarget(""), true);
	assert.equal(isEmptyCopyTarget("[]\n"), false);
	assert.equal(isEmptyCopyTarget("\n"), false);
});

test("unsupported format falls back to one URL per line", () => {
	assert.equal(
		formatUrlList([{ title: "Example", url: "https://example.com" }], "unknown"),
		"https://example.com\n",
	);
});

test("plain URL list passes URLs and control characters through unchanged", () => {
	const url = " https://example.com/a\u0001b\r\n ";
	assert.equal(formatUrlList([{ title: "Ignored", url }], "url"), `${url}\n`);
});

test("tab titles pass control characters to existing output formatters", () => {
	const tabs = [{ title: "Alpha\tBeta\r\nGamma", url: "https://example.com" }];

	assert.equal(formatUrlList(tabs, "csv"), '"Alpha\tBeta\r\nGamma",https://example.com\n');
});

test("sortLines supports alphabetic and natural ordering", () => {
	const lines = ["item10", "Item2", "item1"];

	assert.deepEqual(sortLines(lines), lines);
	assert.deepEqual(sortLines(lines, "alphabetic"), ["Item2", "item1", "item10"]);
	assert.deepEqual(sortLines(lines, "natural"), ["Item2", "item1", "item10"]);
});

test("standard sort uses case-sensitive UTF-16 code unit order", () => {
	assert.deepEqual(
		sortLines(["\u{10000}", "\uE000", "a", "A", "Z"], "alphabetic"),
		["A", "Z", "a", "\u{10000}", "\uE000"],
	);
});

test("natural sort compares numeric runs numerically and uses UTF-16 text order", () => {
	assert.deepEqual(
		sortLines(["a10", "A2", "a2", "a01", "a1"], "natural"),
		["A2", "a01", "a1", "a2", "a10"],
	);
});

test("natural sort compares whole strings after equal-valued digit runs", () => {
	assert.deepEqual(
		sortLines(["a1", "a001", "a01", "a01b", "a1c"], "natural"),
		["a001", "a01", "a01b", "a1", "a1c"],
	);
});

test("sortTabs sorts tab records by decoded URL values regardless of format", () => {
	const tabs = [
		{ title: "Third title", url: "https://example.com/10" },
		{ title: "Second title", url: "https://example.com/2" },
		{ title: "First title", url: "https://example.com/1" },
	];

	assert.deepEqual(
		sortTabs(tabs, "natural", "csv").map(tab => tab.title),
		["First title", "Second title", "Third title"],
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
	assert.equal(buildFormattedMessage(3), "Formatted 3 records");
});

test("formatted record counting handles structured multiline output", () => {
	assert.equal(countFormattedRecords("[]\n", "json"), 0);
	assert.equal(
		countFormattedRecords('[\n\t{"title":"Line\\nbreak","url":"https://example.com"}\n]\n', "json"),
		1,
	);
	assert.equal(
		countFormattedRecords('"Alpha\nBeta",https://example.com\nGamma,https://example.org\n', "csv"),
		2,
	);
	assert.equal(
		countFormattedRecords('"Alpha\tBeta"\thttps://example.com\nGamma\thttps://example.org\n', "tsv"),
		2,
	);
	assert.equal(countFormattedRecords("[First](https://example.com)\n[Second](https://example.org)\n", "markdown-link"), 2);
	assert.equal(countFormattedRecords("| title | url |\n| --- | --- |\n| Alpha | https://example.com |\n", "markdown-table"), 1);
	assert.equal(countFormattedRecords('<a href="https://example.com">Alpha</a>\n<a href="https://example.org">Beta</a>\n', "html-link"), 2);
	assert.equal(countFormattedRecords("https://example.com\n\nhttps://example.org\n", "url"), 2);
});

test("edited text uses line count in copy status", () => {
	assert.equal(countTextLines(""), 0);
	assert.equal(countTextLines("Alpha\n"), 1);
	assert.equal(countTextLines("Alpha\n\nBeta\n"), 3);
	assert.equal(countTextLines("\n"), 1);
	assert.equal(countTextLines("\r\n"), 1);
	assert.equal(countTextLines("\r"), 1);
	assert.equal(countTextLines("Alpha\r\nBeta\rGamma\n"), 3);
	assert.equal(buildCopiedLinesMessage(countTextLines("")), "Copied 0 lines");
	assert.equal(buildCopiedLinesMessage(1), "Copied 1 line");
	assert.equal(buildCopiedLinesMessage(3), "Copied 3 lines");
	assert.equal(buildEditedLinesMessage(countTextLines("\n")), "1 line");
});

test("copy and format status messages use records without trailing periods", () => {
	assert.equal(buildCopiedMessage(0), "Copied 0 records");
	assert.equal(buildCopiedMessage(1), "Copied 1 record");
	assert.equal(buildCopiedMessage(3), "Copied 3 records");
	assert.equal(buildFormattedMessage(0), "Formatted 0 records");
	assert.equal(buildFormattedMessage(1), "Formatted 1 record");
	assert.equal(buildFormattedMessage(3), "Formatted 3 records");
});

test("Plain URL with one empty record is counted as one record", () => {
	assert.equal(formatUrlList([{ title: "Empty", url: "" }], "url"), "\n");
	assert.equal(
		buildCopiedMessage(1),
		"Copied 1 record",
	);
});
