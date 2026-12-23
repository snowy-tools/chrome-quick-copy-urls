import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

test("Quick copy keeps offscreen copy when popup display fails", () => {
	const source = readFileSync(
		new URL("../src/background/service-worker.js", import.meta.url),
		"utf8",
	);
	
	assert.match(
		source,
		/await collectUrls\([\s\S]*?const popupStatus = await openPopup\(chrome\.action,[\s\S]*?if \(popupStatus !== "failed"\)[\s\S]*?recordQuickCopyScope/,
	);
	assert.doesNotMatch(
		source,
		/popupStatus.*(?:Clipboard|navigator\.clipboard|execCommand)/i,
	);
});

test("Quick copy defers tabScope storage until popup display", () => {
	const source = readFileSync(
		new URL("../src/background/service-worker.js", import.meta.url),
		"utf8",
	);
	
	assert.match(
		source,
		/Quick copyのscopeはポップアップ表示後に記録する/,
	);
	assert.match(
		source,
		/if \(!copy\)\s*\n\s*storageUpdate\.tabScope = normalizedScope/,
	);
	assert.match(
		source,
		/const popupStatus = await openPopup\(chrome\.action,[\s\S]*?\);\s*\n\s*if \(popupStatus !== "failed"\)\s*\n\s*await recordQuickCopyScope\(tabScope\)/,
	);
});

test("offscreen copy uses execCommand without attempting Clipboard API", () => {
	let clipboardApiCalls = 0;
	let createdTextarea;
	const warnings = [];
	const context = vm.createContext({
		chrome: {
			runtime: {
				onMessage: {
					addListener() {},
				},
			},
		},
		console: {
			warn(...args) {
				warnings.push(args);
			},
		},
		document: {
			body: {
				appendChild(textarea) {
					createdTextarea = textarea;
				},
				removeChild() {},
			},
			createElement() {
				return {
					style: {},
					focus() {},
					select() {},
				};
			},
			execCommand(command) {
				assert.equal(command, "copy");
				return true;
			},
		},
		navigator: {
			clipboard: {
				writeText() {
					clipboardApiCalls++;
				},
			},
		},
	});

	vm.runInContext(
		readFileSync(new URL("../src/offscreen/offscreen.js", import.meta.url), "utf8"),
		context,
	);

	assert.equal(vm.runInContext('copyText("https://example.com")', context), true);
	assert.equal(createdTextarea.value, "https://example.com");
	assert.equal(clipboardApiCalls, 0);
	assert.deepEqual(warnings, []);
});
