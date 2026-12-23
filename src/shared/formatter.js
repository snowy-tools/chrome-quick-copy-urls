/**
 * タブ情報から表示用のテキストを生成する。
 *
 * @typedef {Object} TabLike
 * @property {string} title タブタイトル。
 * @property {string} url タブURL。
 */

/**
 * フォーマット時に使用するエスケープ関数群
 *
 * @typedef {Object} FormatterEscapers
 * @property {function(string): string} [title] タイトル文字列をエスケープ/エンコードする関数。
 * @property {function(string): string} [url] URL文字列をエスケープ/エンコードする関数。
 */

/**
 * フォーマッタの設定定義
 *
 * @typedef {Object} FormatterConfig
 * @property {function({title: string, url: string}): string} formatItem アイテム1件分の文字列を生成する関数。
 * @property {string} [prefix] (Optional) 出力全体の前方に付与する文字列。
 * @property {string} [suffix] (Optional) 出力全体の後方に付与する文字列。
 * @property {string} [separator] (Optional) 各アイテム要素を結合する際の区切り文字。
 * @property {FormatterEscapers | null} [escapers] (Optional) タイトルとURLに対するエスケープ処理関数群。
 * @property {string} [defaultTitle] (Optional) タイトルが空文字の場合に使用する代替文字列。
 * @property {string} [emptyText] (Optional) タブが0件の場合に出力する文字列。未指定時は prefix + suffix が出力される。
 */

/**
 * 各フォーマット形式とフォーマッタ設定の紐付け
 * @type {Object.<string, FormatterConfig>}
 */
const FORMATTERS = {
	"url": {
		formatItem: ({ url }) => `${url}\n`,
	},
	"tsv": {
		formatItem: ({ title, url }) => `${title}\t${url}\n`,
		escapers: { title: value => escapeDelimitedCell(value, "\t"), url: value => escapeDelimitedCell(value, "\t") },
	},
	"csv": {
		formatItem: ({ title, url }) => `${title},${url}\n`,
		escapers: { title: value => escapeDelimitedCell(value, ","), url: value => escapeDelimitedCell(value, ",") },
	},
	"json": {
		prefix: "[\n",
		formatItem: ({ title, url }) => JSON.stringify({ title, url }, null, 2).replace(/^/gm, "  "),
		separator: ",\n",
		suffix: "\n]\n",
		emptyText: "[]\n",
		escapers: null, // JSON.stringifyがエンコードを担うため不要
	},
	"markdown-link": {
		formatItem: ({ title, url }) => `[${title}](${url})\n`,
		defaultTitle: "Untitled",
		escapers: { title: escapeMarkdownLinkText, url: encodeMarkdownLinkURL },
	},
	"markdown-list": {
		formatItem: ({ title, url }) => `- [${title}](${url})\n`,
		defaultTitle: "Untitled",
		escapers: { title: escapeMarkdownLinkText, url: encodeMarkdownLinkURL },
	},
	"markdown-table": {
		prefix: "| title | url |\n| --- | --- |\n",
		formatItem: ({ title, url }) => `| ${title} | ${url} |\n`,
		defaultTitle: "Untitled",
		escapers: { title: escapeMarkdownTableCell, url: encodeMarkdownTableURL },
	},
	"html-link": {
		formatItem: ({ title, url }) => `<a href="${url}">${title}</a>\n`,
		defaultTitle: "Untitled",
		escapers: { title: escapeHtmlText, url: escapeHtmlAttribute },
	},
	"html-list": {
		prefix: "<ul>\n",
		formatItem: ({ title, url }) => `\t<li><a href="${url}">${title}</a></li>\n`,
		suffix: "</ul>\n",
		defaultTitle: "Untitled",
		escapers: { title: escapeHtmlText, url: escapeHtmlAttribute },
	},
};

const DELIMITED_CELL_ESCAPE_PATTERN = /["\r\n]/;

/**
 * コピー対象文字列の改行をLFへ統一する。
 *
 * @param {string} text コピー対象文字列。
 * @returns {string} 正規化後の文字列。
 */
export function normalizeLineBreaksToLf(text) {
	return String(text ?? "").replace(/\r\n|\r|\n/g, "\n");
}

/**
 * コピー対象文字列が空出力か判定する。
 *
 * @param {unknown} text コピー対象文字列。
 * @returns {boolean} 文字列が空の場合 true。
 */
export function isEmptyCopyTarget(text) {
	return typeof text === "string" ? text.length === 0 : String(text ?? "").length === 0;
}

/**
 * @param {TabLike[]} tabs タブ一覧。
 * @param {string} format 出力形式。
 * @param {boolean} formulaMitigation 数式対策を適用するかどうか。
 * @returns {string} 生成した文字列。
 */
export function formatUrlList(tabs, format, formulaMitigation = false) {
	const def = FORMATTERS[format] ?? FORMATTERS["url"];
	const prefix = def.prefix ?? "";
	const suffix = def.suffix ?? "";
	const separator = def.separator ?? "";
	
	// タブが0件の場合のフォールバック
	if (!tabs?.length)
		return def.emptyText ?? `${prefix}${suffix}`;
	
	const items = tabs.map(tab => {
		let title = tab.title ?? "";
		let url = tab.url ?? "";
		
		// マークダウン・HTML系など、defaultTitleが設定されている場合は空文字を補完
		if (!title && def.defaultTitle)
			title = def.defaultTitle;

		if (formulaMitigation && (format === "tsv" || format === "csv")) {
			title = mitigateFormulaValue(title);
			url = mitigateFormulaValue(url);
		}
		
		// 指定されたエンコーダでタイトルとURLをエスケープ/エンコード
		title = def.escapers?.title?.(title) ?? title;
		url = def.escapers?.url?.(url) ?? url;
		
		return def.formatItem({ title, url });
	});
	
	// 各要素を結合し、前後にprefix/suffixを付与（suffixには改行を含める）
	return `${prefix}${items.join(separator)}${suffix}`;
}

/**
 * フォーマット済みテキストに含まれるレコード件数を数える。
 *
 * @param {string} text フォーマット済みテキスト。
 * @param {string} format 出力形式。
 * @returns {number} レコード件数。
 */
export function countFormattedRecords(text, format) {
	const value = String(text ?? "");
	if (!value.trim())
		return 0;

	if (format === "json") {
		try {
			const parsed = JSON.parse(value);
			return Array.isArray(parsed) ? parsed.length : 0;
		} catch (error) {
			return 0;
		}
	}

	if (format === "csv")
		return countDelimitedRecords(value, ",");

	if (format === "tsv")
		return countDelimitedRecords(value, "\t");

	if (format === "markdown-link")
		return (value.match(/\]\([^)\r\n]*\)(?:\r?\n|$)/g) ?? []).length;

	if (format === "markdown-list")
		return (value.match(/^- \[.+?\]\(.+?\)$/gm) ?? []).length;

	if (format === "markdown-table") {
		const lines = value.split(/\r\n|\r|\n/);
		return lines.filter((line, index) => index >= 2 && line.startsWith("| ") && line.endsWith(" |")).length;
	}

	if (format === "html-link")
		return (value.match(/<a\s[^>]*href=/gi) ?? []).length;

	if (format === "html-list")
		return (value.match(/<li\b/gi) ?? []).length;

	return value
		.split(/\r\n|\r|\n/)
		.filter(line => line.trim() !== "")
		.length;
}

/**
 * 編集済みテキストの行数を数える。
 * 末尾の改行は空の行を追加しないため無視し、内部の空行は行として数える。
 *
 * @param {string} text テキスト。
 * @returns {number} 行数。
 */
export function countTextLines(text) {
	const value = String(text ?? "");
	if (!value)
		return 0;

	const content = value.replace(/(?:\r\n|\r|\n)+$/, "");
	if (!content)
		return /^[\r\n]+$/.test(value) ? 1 : 0;
	
	return content.split(/\r\n|\r|\n/).length;
}

/**
 * クォートされたセル内の改行を無視して区切り形式のレコード件数を数える。
 *
 * @param {string} text CSVまたはTSVテキスト。
 * @param {string} delimiter レコード内の区切り文字。
 * @returns {number} レコード件数。
 */
function countDelimitedRecords(text, delimiter) {
	let count = 0;
	let inQuotes = false;
	let recordHasContent = false;

	for (let index = 0; index < text.length; index++) {
		const character = text[index];

		if (character === '"') {
			if (inQuotes && text[index + 1] === '"') {
				recordHasContent = true;
				index++;
			} else {
				inQuotes = !inQuotes;
				recordHasContent = true;
			}
		} else if (!inQuotes && (character === "\r" || character === "\n")) {
			if (recordHasContent)
				count++;

			recordHasContent = false;
			if (character === "\r" && text[index + 1] === "\n")
				index++;
		} else if (!inQuotes && character !== delimiter) {
			recordHasContent = true;
		}
	}

	if (recordHasContent)
		count++;

	return count;
}


/**
 * 区切り文字形式のセル値をエスケープする。
 *
 * @param {string} value セル文字列。
 * @param {string} delimiter セルの区切り文字。
 * @returns {string} エスケープ済みセル文字列。
 */
function escapeDelimitedCell(value, delimiter) {
	const text = String(value ?? "");
	if (text.includes(delimiter) || DELIMITED_CELL_ESCAPE_PATTERN.test(text))
		return `"${text.replaceAll('"', '""')}"`;
	return text;
}

/**
 * スプレッドシートで数式として解釈される先頭文字を持つセル値を無害化する。
 *
 * @param {unknown} value セル値。
 * @returns {string} 数式対策を適用したセル値。
 */
function mitigateFormulaValue(value) {
	const text = String(value ?? "");
	return /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
}

/**
 * HTMLエスケープを施す。
 *
 * @param {string} value 文字列。
 * @returns {string} エスケープ済み文字列。
 */
function escapeHtmlText(value) {
	let result = "";
	const text = String(value ?? "");

	for (const character of text) {
		if (character === "&")
			result += "&amp;";
		else if (character === "<")
			result += "&lt;";
		else if (character === ">")
			result += "&gt;";
		else if (character === "\r")
			result += "&#13;";
		else if (character === "\n")
			result += "&#10;";
		else
			result += character;
	}

	return result;
}

/**
 * HTML属性で解析を壊す文字だけをエスケープする。
 *
 * @param {string} value URL文字列。
 * @returns {string} エスケープ済み文字列。
 */
function escapeHtmlAttribute(value) {
	let result = "";
	const text = String(value ?? "");

	for (const character of text) {
		const code = character.charCodeAt(0);
		if (character === "&")
			result += "&amp;";
		else if (character === "<")
			result += "&lt;";
		else if (character === ">")
			result += "&gt;";
		else if (character === '"')
			result += "&quot;";
		else if (code <= 0x1f || code === 0x7f)
			result += `&#${code};`;
		else
			result += character;
	}

	return result;
}

/**
 * Markdownで安全に埋め込めるURL文字列に変換する。
 *
 * @param {string} url URL文字列。
 * @returns {string} エンコード後のURL文字列。
 */
function encodeMarkdownLinkURL(url) {
	const text = String(url ?? "");
	const unmatched = getUnmatchedMarkdownParentheses(text);
	let result = "";

	for (let index = 0; index < text.length; index++) {
		const character = text[index];
		const code = character.charCodeAt(0);

		if (character === "&" && isEntityShapedSequence(text, index)) {
			result += "&#38;";
		} else if (character === "\\" ||
			character === "<" ||
			character === ">" ||
			character === " " ||
			(code <= 0x1f || code === 0x7f) ||
			unmatched.has(index)) {
			result += `&#${code};`;
		} else {
			result += character;
		}
	}

	return result;
}

/**
 * Markdownテーブルセル内のURLをエスケープする。
 *
 * @param {string} url URL文字列。
 * @returns {string} エスケープ後のURL文字列。
 */
function encodeMarkdownTableURL(url) {
	return encodeMarkdownLinkURL(url).replaceAll("|", "&#124;");
}

/**
 * Markdownのリンクテキスト用に特殊文字をエスケープする。
 *
 * @param {string} title タイトル文字列。
 * @returns {string} エスケープ後のタイトル文字列。
 */
function escapeMarkdownLinkText(title) {
	let result = "";
	const text = String(title ?? "");

	for (let index = 0; index < text.length; index++) {
		const character = text[index];
		if (character === "&" && isEntityShapedSequence(text, index)) {
			result += "&#38;";
		} else if (character === "\\" ||
			character === "`" ||
			character === "*" ||
			character === "_" ||
			character === "[" ||
			character === "]" ||
			character === "<" ||
			character === ">" ||
			character === "~" ||
			character === "\r" ||
			character === "\n") {
			result += `&#${character.charCodeAt(0)};`;
		} else {
			result += character;
		}
	}

	return result;
}

/**
 * Markdownテーブルのセル文字列をエスケープする。
 *
 * @param {string} value セル文字列。
 * @returns {string} エスケープ済みセル文字列。
 */
function escapeMarkdownTableCell(value) {
	return escapeMarkdownLinkText(value)
		.replaceAll("|", "&#124;");
}

/**
 * 指定位置からentity-shaped sequenceが始まるか判定する。
 *
 * @param {string} text 対象文字列。
 * @param {number} index 判定位置。
 * @returns {boolean} entity-shaped sequenceの場合 true。
 */
function isEntityShapedSequence(text, index) {
	return /^&(?:[A-Za-z][A-Za-z0-9]*;|#[0-9]+;|#[xX][0-9A-Fa-f]+;)/.test(text.slice(index));
}

/**
 * Markdownリンクの未対応括弧位置を取得する。
 *
 * @param {string} url URL文字列。
 * @returns {Set<number>} 未対応括弧の文字位置。
 */
function getUnmatchedMarkdownParentheses(url) {
	const unmatched = new Set();
	const stack = [];

	for (let index = 0; index < url.length; index++) {
		const character = url[index];
		if (character === "(") {
			if (stack.length >= 32) {
				unmatched.add(index);
				stack.push(-1);
			} else {
				stack.push(index);
			}
		} else if (character === ")") {
			if (!stack.length) {
				unmatched.add(index);
			} else {
				const opening = stack.pop();
				if (opening === -1)
					unmatched.add(index);
			}
		}
	}

	for (const index of stack) {
		if (index !== -1)
			unmatched.add(index);
	}

	return unmatched;
}
