import assert from "node:assert/strict";
import test from "node:test";

import {
	isSpecialUrl,
	normalizeAndFilterTabs,
	normalizeUrl,
	safeDecodeUrl,
} from "../src/shared/filter.js";

test("isSpecialUrl recognizes browser and non-web protocols", () => {
	for (const url of [
		"about:blank",
		"chrome://extensions/",
		"chrome-extension://abcdef/page.html",
		"devtools://devtools/bundled/devtools_app.html",
		"edge://settings/",
		"javascript:void(0)",
		"data:text/plain,hello",
		"file:///tmp/example.txt",
		"mailto:user@example.com",
		"tel:+123456789",
		"ftp://example.com/file.txt",
		"ws://example.com/socket",
		"wss://example.com/socket",
		"blob:https://example.com/id",
	]) {
		assert.equal(isSpecialUrl(url), true, url);
	}

	assert.equal(isSpecialUrl("https://example.com"), false);
});

test("isSpecialUrl leaves empty and parse-failed URLs unclassified", () => {
	assert.equal(isSpecialUrl(""), false);
	assert.equal(isSpecialUrl("   "), false);
	assert.equal(isSpecialUrl("not a url"), false);
});

test("isSpecialUrl excludes every determinable non-web scheme", () => {
	assert.equal(isSpecialUrl("custom-scheme://example.com"), true);
	assert.equal(isSpecialUrl("HTTP://example.com"), false);
	assert.equal(isSpecialUrl("  https://example.com/path  "), false);
});

test("normalizeAndFilterTabs excludes blank and special URLs", () => {
	const tabs = [
		{ id: 1, title: "Blank", url: "   " },
		{ id: 2, title: "Special", url: "chrome://extensions/" },
		{ id: 3, title: "Web", url: "https://example.com/path" },
	];

	assert.deepEqual(
		normalizeAndFilterTabs(tabs, {
			filterBlankUrls: true,
			filterSpecialUrls: true,
		}),
		[{ id: 3, title: "Web", url: "https://example.com/path" }],
	);
});

test("blank URL filter defaults to disabled", () => {
	const tabs = [
		{ title: "Blank", url: "" },
		{ title: "Web", url: "https://example.com" },
	];

	assert.deepEqual(
		normalizeAndFilterTabs(tabs).map(tab => tab.title),
		["Blank", "Web"],
	);
});

test("pendingUrl is used only for empty or undefined tab.url", () => {
	const tabs = [
		{ title: "Empty", url: "", pendingUrl: "https://pending.example" },
		{ title: "Undefined", pendingUrl: "https://fallback.example" },
		{ title: "Both unavailable" },
		{ title: "Space", url: " ", pendingUrl: "https://ignored.example" },
	];

	assert.deepEqual(
		normalizeAndFilterTabs(tabs, {
			filterBlankUrls: false,
			usePendingUrl: true,
			preserveUrls: true,
		}).map(tab => tab.url),
		["https://pending.example", "https://fallback.example", "", " "],
	);

	assert.deepEqual(
		normalizeAndFilterTabs(tabs, {
			filterBlankUrls: false,
			usePendingUrl: false,
			preserveUrls: true,
		}).map(tab => tab.url),
		["", "", "", " "],
	);
});

test("duplicate detection uses exact URL keys and includes empty URLs", () => {
	const tabs = [
		{ title: "First", url: "HTTPS://EXAMPLE.COM/A%2Fb" },
		{ title: "Second", url: "https://example.com/a%2fb" },
		{ title: "Path case", url: "https://example.com/A%2fb" },
		{ title: "Empty 1", url: "" },
		{ title: "Empty 2", url: "" },
	];

	const filtered = normalizeAndFilterTabs(tabs, {
		filterBlankUrls: false,
		filterSpecialUrls: false,
		filterDuplicateUrls: true,
	});

	assert.deepEqual(filtered.map(tab => tab.title), ["First", "Second", "Path case", "Empty 1"]);
});

test("duplicate hex digit case option ignores percent-encoded hex letter case", () => {
	const tabs = [
		{ title: "Upper", url: "https://example.com/a%2Fb" },
		{ title: "Lower", url: "https://example.com/a%2fb" },
	];

	const filtered = normalizeAndFilterTabs(tabs, {
		filterBlankUrls: false,
		filterDuplicateUrls: true,
		duplicateHexCase: true,
		preserveUrls: true,
	});

	assert.deepEqual(filtered.map(tab => tab.title), ["Upper"]);
});

test("plain URL pass-through preserves whitespace and control characters", () => {
	const tabs = [
		{ title: "Control", url: " https://example.com/a\u0001b\r\n " },
	];

	assert.deepEqual(
		normalizeAndFilterTabs(tabs, {
			filterBlankUrls: false,
			decodeUrls: true,
			preserveUrls: true,
		}),
		[{ id: null, title: "Control", url: " https://example.com/a\u0001b\r\n " }],
	);
});

test("normal output preserves received URL strings", () => {
	const tabs = [
		{ title: "Whitespace", url: " https://example.com/a%20b " },
		{ title: "Control", url: "https://example.com/a\u0009b\u0001c" },
		{ title: "Percent", url: "https://example.com/%E0%A4%A" },
	];
	
	assert.deepEqual(
		normalizeAndFilterTabs(tabs, {
			filterBlankUrls: false,
			decodeUrls: false,
			preserveUrls: false,
		}).map(tab => tab.url),
		[
			" https://example.com/a%20b ",
			"https://example.com/a\u0009b\u0001c",
			"https://example.com/%E0%A4%A",
		],
	);
});

test("plain URL output applies decoding when enabled", () => {
	const tabs = [
		{ title: "Hash", url: "https://example.com/?value=%23%EF%B8%8F%E2%83%A3" },
		{ title: "Asterisk", url: "https://example.com/?value=%2A%EF%B8%8F%E2%83%A3" },
		{ title: "Digit", url: "https://example.com/?value=1%EF%B8%8F%E2%83%A3" },
	];

	assert.deepEqual(
		normalizeAndFilterTabs(tabs, {
			filterBlankUrls: false,
			decodeUrls: true,
			preserveUrls: true,
		}).map(tab => tab.url),
		[
			"https://example.com/?value=%23️⃣",
			"https://example.com/?value=*️⃣",
			"https://example.com/?value=1️⃣",
		],
	);
});

test("plain URL duplicate detection compares decoded output", () => {
	const tabs = [
		{ title: "Encoded", url: "https://example.com/?value=%2A" },
		{ title: "Literal", url: "https://example.com/?value=*" },
	];

	assert.deepEqual(
		normalizeAndFilterTabs(tabs, {
			filterDuplicateUrls: true,
			decodeUrls: true,
			preserveUrls: true,
		}).map(tab => tab.title),
		["Encoded", "Literal"],
	);
});

test("duplicate detection uses decoded URL values when decoding is enabled", () => {
	const tabs = [
		{ title: "Encoded", url: "https://example.com/a%20b" },
		{ title: "Literal", url: "https://example.com/a b" },
	];

	const filtered = normalizeAndFilterTabs(tabs, {
		filterBlankUrls: false,
		filterSpecialUrls: false,
		filterDuplicateUrls: true,
		decodeUrls: true,
	});
	
	assert.deepEqual(filtered.map(tab => tab.title), ["Encoded", "Literal"]);
	assert.equal(filtered[0].url, "https://example.com/a%20b");
});

test("normalizeUrl and safeDecodeUrl handle invalid values safely", () => {
	assert.equal(normalizeUrl("  https://example.com  "), "https://example.com/");
	assert.equal(normalizeUrl("not a url"), null);
	assert.equal(safeDecodeUrl("https://example.com/a%20b"), "https://example.com/a%20b");
	assert.equal(safeDecodeUrl("https://example.com/%E0%A4%A"), "https://example.com/%E0%A4%A");
	assert.equal(
		safeDecodeUrl("https://example.com/a%23b?x=a%26b%23c#part%3Fone"),
		"https://example.com/a%23b?x=a%26b%23c#part%3Fone",
	);
});

test("safeDecodeUrl decodes the whole string without requiring URL parsing", () => {
	assert.equal(
		safeDecodeUrl("not a url/%E3%81%82/%2F?literal=%25"),
		"not a url/あ/%2F?literal=%25",
	);
	assert.equal(
		safeDecodeUrl("%2A%EF%B8%8F%E2%83%A3"),
		"*️⃣",
	);
	assert.equal(
		safeDecodeUrl("1%EF%B8%8F%E2%83%A3"),
		"1️⃣",
	);
	assert.equal(
		safeDecodeUrl("%23%EF%B8%8F%E2%83%A3"),
		"%23️⃣",
	);
});

test("safeDecodeUrl preserves malformed, separated, and excluded characters", () => {
	assert.equal(safeDecodeUrl("%2%35"), "%2%35");
	assert.equal(safeDecodeUrl("%E3%81%82%FF"), "あ%FF");
	assert.equal(safeDecodeUrl("%20%09%0A%00"), "%20%09%0A%00");
	assert.equal(safeDecodeUrl("%E2%80%8C"), "%E2%80%8C");
	assert.equal(safeDecodeUrl("%E4%B8%80"), "一");
});
