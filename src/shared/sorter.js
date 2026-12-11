const NATURAL_COLLATOR = new Intl.Collator(undefined, {
	numeric: true,
	sensitivity: "base",
});

/**
 * 行一覧を標準または自然順でソートする。
 *
 * @param {string[]} lines ソート対象の行一覧。
 * @param {"none"|"alphabetic"|"natural"} sortMode ソート方式。
 * @returns {string[]} ソート後の行一覧。
 */
export function sortLines(lines, sortMode = "none") {
	const values = Array.isArray(lines) ? [...lines] : [];

	if (sortMode === "none")
		return values;
	if (sortMode === "natural")
		return values.sort(NATURAL_COLLATOR.compare);

	return values.sort();
}

/**
 * タブレコードを表示用フォーマットに応じた項目でソートする。
 *
 * @param {Array<{title?: string, url?: string}>} tabs タブレコード一覧。
 * @param {"none"|"alphabetic"|"natural"} sortMode ソート方式。
 * @param {string} format 出力フォーマット。
 * @returns {Array<{title?: string, url?: string}>} ソート済みタブレコード一覧。
 */
export function sortTabs(tabs, sortMode = "none", format = "url") {
	const values = Array.isArray(tabs) ? [...tabs] : [];
	const titleBasedFormats = new Set([
		"csv",
		"tsv",
		"json",
		"html-link",
		"markdown-link",
	]);
	const getSortValue = tab => {
		if (titleBasedFormats.has(format))
			return String(tab.title ?? "");
		return String(tab.url ?? "");
	};

	if (sortMode === "none")
		return values;
	if (sortMode === "natural")
		return values.sort((left, right) => NATURAL_COLLATOR.compare(getSortValue(left), getSortValue(right)));

	return values.sort((left, right) => getSortValue(left).localeCompare(getSortValue(right)));
}
