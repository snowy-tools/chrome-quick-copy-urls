/**
 * @typedef {Object} TabEntry
 * @property {number|null} id タブID。
 * @property {string} title タブタイトル。
 * @property {string} url タブURL。
 */

/**
 * 収集されたタブ一覧から、空白URL除去や重複除去、特殊URL除外を適用した一覧を返す。
 *
 * @param {Array<{id?: number | null, title?: string, url?: string}>} tabs タブ一覧。
 * @param {{ filterBlankUrls?: boolean, filterDuplicateUrls?: boolean, filterSpecialUrls?: boolean, decodeUrls?: boolean, usePendingUrl?: boolean, duplicateHexCase?: boolean }} [options] 除去オプション。
 * @returns {TabEntry[]} 正規化済みタブ一覧。
 */
export function normalizeAndFilterTabs(tabs, options = {}) {
	const filterBlankUrls = options.filterBlankUrls ?? false;
	const filterDuplicateUrls = options.filterDuplicateUrls ?? false;
	const filterSpecialUrls = options.filterSpecialUrls ?? false;
	const decodeUrls = options.decodeUrls ?? false;
	const usePendingUrl = options.usePendingUrl ?? false;
	const duplicateHexCase = options.duplicateHexCase === true;
	const seenUrls = new Set();
	
	return tabs.reduce((result, tab) => {
		// 文字列以外の型（undefined/null等）も空文字として安全に文字列化する
		// これによりユーザーは「空文字が混ざっている = 正常でないタブが存在する」ことに間接的に気付ける
		// (将来的にはユーザーに直接警告を表示するべき)
		const tabUrl = typeof tab?.url === "string" ? tab.url : "";
		let rawUrl = tabUrl;
		if (usePendingUrl && tabUrl === "") {
			rawUrl = typeof tab?.pendingUrl === "string" ? tab.pendingUrl : "";
		}
		const trimmedUrl = rawUrl.trim();
		
		if (filterBlankUrls && trimmedUrl.length === 0)
			return result;
		
		if (filterSpecialUrls && isSpecialUrl(trimmedUrl))
			return result;
		
		const outputUrl = decodeUrls ? safeDecodeUrl(rawUrl) : rawUrl;
		
		// 完全一致を基本にし、空URLも重複比較に含める。
		if (filterDuplicateUrls) {
			const comparisonUrl = outputUrl;
			const key = duplicateHexCase
				? normalizeDuplicateHexCase(comparisonUrl)
				: comparisonUrl;
			
			if (seenUrls.has(key))
				return result;
			
			seenUrls.add(key);
		}
		
		result.push({
			id: tab.id ?? null,
			title: tab.title ?? "",
			url: outputUrl,
		});
		
		return result;
	}, []);
}

function normalizeDuplicateHexCase(value) {
	return String(value ?? "").replace(/%([0-9a-f]{2})/gi, (match, hex) => `%${hex.toUpperCase()}`);
}

/**
 * 特殊URLを除外する。
 *
 * @param {string} value URL文字列。
 * @returns {boolean} 除外対象なら true。
 */
export function isSpecialUrl(value) {
	const url = value.trim();
	
	if (!url)
		return false;

	try {
		const protocol = new URL(url).protocol.toLowerCase();
		return protocol !== "http:" && protocol !== "https:";
	} catch (error) {
		return false;
	}
}

/**
 * URLを安定した形式へ正規化する。
 *
 * @param {string} value URL文字列。
 * @returns {string | null} 正規化済み URL または null。
 */
export function normalizeUrl(value) {
	try {
		const url = new URL(value.trim());
		
		return url.href;
	} catch (error) {
		return null;
	}
}

/**
 * URLを安全にデコードする。壊れたパーセントエンコーディングでは元の文字列を保持する。
 *
 * @param {string} value デコード対象のURL。
 * @returns {string} デコード済みURL。
 */
export function safeDecodeUrl(value) {
	const url = String(value ?? "");
	return decodeUrlComponent(url);
}

const UNRESERVED_ASCII = /^[A-Za-z0-9\-._~]$/;
const STRUCTURAL_PERCENT_BYTES = new Set([
	"21", "23", "24", "26", "27", "28", "29", "2a", "2b", "2c",
	"2f", "20", "3a", "3b", "3d", "3f", "40", "5b", "5c", "5d", "25",
]);

/**
 * URL構造を変え得る予約文字を保持したまま、読みやすい文字をデコードする。
 *
 * @param {string} value URLパス・クエリ・フラグメントの一部。
 * @returns {string} 安全にデコードした文字列。
 */
function decodeUrlComponent(value) {
	let result = "";

	for (let index = 0; index < value.length;) {
		const keycapMatch = matchKeycapSequence(value, index);
		if (keycapMatch) {
			result += keycapMatch.decoded;
			index = keycapMatch.end;
			continue;
		}

		if (value[index] !== "%" || !/^[0-9a-f]{2}$/i.test(value.slice(index + 1, index + 3))) {
			if (value[index] === "%" && value.length - index >= 3) {
				result += value.slice(index, index + 3);
				index += 3;
			} else if (value[index] === "%") {
				result += value[index];
				index++;
			} else {
				result += value[index];
				index++;
			}
			continue;
		}

		const byte = value.slice(index + 1, index + 3).toLowerCase();
		if (STRUCTURAL_PERCENT_BYTES.has(byte)) {
			result += value.slice(index, index + 3);
			index += 3;
			continue;
		}

		let encodedRun = "";
		while (index < value.length && value[index] === "%" && /^[0-9a-f]{2}$/i.test(value.slice(index + 1, index + 3))) {
			const runByte = value.slice(index + 1, index + 3).toLowerCase();
			if (STRUCTURAL_PERCENT_BYTES.has(runByte))
				break;
			encodedRun += value.slice(index, index + 3);
			index += 3;
		}
		
		result += decodeEncodedUtf8Run(encodedRun);
	}
	
	return result;
}

function decodeEncodedUtf8Run(encodedRun) {
	if (!encodedRun)
		return "";
	
	const triplets = encodedRun.match(/%[0-9a-f]{2}/gi) ?? [];
	let result = "";
	let index = 0;
	
	while (index < triplets.length) {
		const firstByte = Number.parseInt(triplets[index].slice(1), 16);
		if (firstByte <= 0x7f) {
			const character = String.fromCharCode(firstByte);
			result += UNRESERVED_ASCII.test(character) ? character : triplets[index];
			index++;
			continue;
		}
		
		let byteLength = 0;
		if (firstByte >= 0xc2 && firstByte <= 0xdf)
			byteLength = 2;
		else if (firstByte >= 0xe0 && firstByte <= 0xef)
			byteLength = 3;
		else if (firstByte >= 0xf0 && firstByte <= 0xf4)
			byteLength = 4;
		
		if (byteLength === 0 || index + byteLength > triplets.length) {
			result += triplets[index];
			index++;
			continue;
		}
		
		const bytes = triplets.slice(index, index + byteLength).map(triplet =>
			Number.parseInt(triplet.slice(1), 16),
		);
		const original = triplets.slice(index, index + byteLength).join("");

		try {
			const decoded = new TextDecoder("utf-8", { fatal: true }).decode(
				new Uint8Array(bytes),
			);
			result += isDecodableUnicodeText(decoded) ? decoded : original;
		} catch (error) {
			result += original;
		}
		index += byteLength;
	}

	return result;
}

function isDecodableUnicodeText(value) {
	if (value.length === 0)
		return false;
	if (/^[#*0-9]\uFE0F\u20E3$/u.test(value))
		return true;
	
	for (const character of value) {
		if (UNRESERVED_ASCII.test(character))
			continue;
		if (/^[\u0000-\u001f\u007f-\u009f]$/u.test(character))
			return false;
		if (/\p{Z}/u.test(character))
			return false;
		if (/\p{C}/u.test(character) && !isCompleteRgiEmojiCharacter(character, value))
			return false;
		if (/\p{Default_Ignorable_Code_Point}/u.test(character) && !isCompleteRgiEmojiCharacter(character, value))
			return false;
	}
	
	return true;
}

function isCompleteRgiEmojiCharacter(character, text = "") {
	if (/^[#*0-9]\uFE0F\u20E3$/u.test(text))
		return true;
	return /^(?:\p{Emoji_Presentation}|\p{Emoji_Modifier})$/u.test(character);
}

function matchKeycapSequence(value, index) {
	const keycaps = [
		{ encoded: "%2A", decoded: "*️⃣" },
	];
	
	for (const keycap of keycaps) {
		if (value.slice(index, index + 3).toUpperCase() === keycap.encoded) {
			const suffix = "%EF%B8%8F%E2%83%A3".toUpperCase();
			if (value.slice(index + 3, index + 3 + suffix.length).toUpperCase() === suffix)
				return { decoded: keycap.decoded, end: index + 3 + suffix.length };
		}
	}
	
	const suffix = "%EF%B8%8F%E2%83%A3".toUpperCase();
	if (value.slice(index, index + suffix.length).toUpperCase() === suffix) {
		const previous = value.slice(Math.max(0, index - 3), index);
		if (/^[1-9]$/.test(value[index - 1]) || previous.toUpperCase() === "%23")
			return { decoded: "\uFE0F\u20E3", end: index + suffix.length };
	}
	
	return null;
}