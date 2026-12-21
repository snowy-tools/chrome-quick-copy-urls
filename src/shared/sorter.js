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
		return values.sort(compareNaturalUtf16);

	return values.sort(compareUtf16);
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
	const getSortValue = tab => {
		return String(tab.url ?? "");
	};

	if (sortMode === "none")
		return values;
	if (sortMode === "natural")
		return values.sort((left, right) => compareNaturalUtf16(getSortValue(left), getSortValue(right)));

	return values.sort((left, right) => compareUtf16(getSortValue(left), getSortValue(right)));
}

/**
 * UTF-16コード単位で文字列を比較する。
 *
 * @param {string} left 左側の文字列。
 * @param {string} right 右側の文字列。
 * @returns {number} 比較結果。
 */
function compareUtf16(left, right) {
	return left === right ? 0 : (left < right ? -1 : 1);
}

/**
 * 数字ランを数値として比較し、それ以外をUTF-16コード単位で比較する。
 *
 * @param {string} left 左側の文字列。
 * @param {string} right 右側の文字列。
 * @returns {number} 比較結果。
 */
function compareNaturalUtf16(left, right) {
	const leftText = String(left ?? "");
	const rightText = String(right ?? "");
	let leftIndex = 0;
	let rightIndex = 0;

	while (leftIndex < leftText.length && rightIndex < rightText.length) {
		const leftDigit = /^\d/.test(leftText.slice(leftIndex));
		const rightDigit = /^\d/.test(rightText.slice(rightIndex));

		if (leftDigit && rightDigit) {
			const leftStart = leftIndex;
			const rightStart = rightIndex;
			while (leftIndex < leftText.length && /^\d/.test(leftText[leftIndex]))
				leftIndex++;
			while (rightIndex < rightText.length && /^\d/.test(rightText[rightIndex]))
				rightIndex++;

			const leftNumber = BigInt(leftText.slice(leftStart, leftIndex));
			const rightNumber = BigInt(rightText.slice(rightStart, rightIndex));
			if (leftNumber !== rightNumber)
				return leftNumber < rightNumber ? -1 : 1;
			continue;
		}

		const leftChar = leftText[leftIndex];
		const rightChar = rightText[rightIndex];
		if (leftChar !== rightChar)
			return compareUtf16(leftChar, rightChar);
		leftIndex++;
		rightIndex++;
	}

	return compareUtf16(leftText.slice(leftIndex), rightText.slice(rightIndex));
}
