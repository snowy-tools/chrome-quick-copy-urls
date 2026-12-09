const NATURAL_COLLATOR = new Intl.Collator(undefined, {
	numeric: true,
	sensitivity: "base",
});

/**
 * 行一覧を標準または自然順でソートする。
 *
 * @param {string[]} lines ソート対象の行一覧。
 * @param {"alphabetic" | "natural"} sortMode ソート方式。
 * @returns {string[]} ソート後の行一覧。
 */
export function sortLines(lines, sortMode = "alphabetic") {
	const values = Array.isArray(lines) ? [...lines] : [];

	if (sortMode === "natural")
		return values.sort(NATURAL_COLLATOR.compare);

	return values.sort();
}
