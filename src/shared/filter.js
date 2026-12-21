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
 * @param {{ filterBlankUrls?: boolean, filterDuplicateUrls?: boolean, filterSpecialUrls?: boolean, decodeUrls?: boolean, preserveUrls?: boolean, usePendingUrl?: boolean }} [options] 除去オプション。
 * @returns {TabEntry[]} 正規化済みタブ一覧。
 */
const URL_WITH_AUTHORITY_PATTERN = /^([a-z][a-z\d+.-]*:)(\/\/)([^/?#]*)/i;
const URL_SCHEME_PATTERN = /^([a-z][a-z\d+.-]*:)/i;

export function normalizeAndFilterTabs(tabs, options = {}) {
	const filterBlankUrls = options.filterBlankUrls ?? true;
	const filterDuplicateUrls = options.filterDuplicateUrls ?? false;
	const filterSpecialUrls = options.filterSpecialUrls ?? false;
	const decodeUrls = options.decodeUrls ?? false;
	const preserveUrls = options.preserveUrls ?? false;
	const usePendingUrl = options.usePendingUrl ?? false;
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
		
		const normalizedUrl = decodeUrls
			? safeDecodeUrl(normalizeUrl(trimmedUrl) ?? trimmedUrl)
			: (normalizeUrl(trimmedUrl) ?? trimmedUrl);
		
		// 重複URLの判定（空文字列でない場合のみ重複判定を実施）
		if (filterDuplicateUrls && normalizedUrl.length > 0) {
			const key = normalizeUrlForComparison(normalizedUrl);
			
			if (seenUrls.has(key))
				return result;
			
			seenUrls.add(key);
		}
		
		result.push({
			id: tab.id ?? null,
			title: tab.title ?? "",
			url: preserveUrls ? rawUrl : normalizedUrl,
		});
		
		return result;
	}, []);
}

function normalizeUrlForComparison(value) {
	const url = String(value ?? "");
	const match = url.match(URL_WITH_AUTHORITY_PATTERN);

	if (!match)
		return url.replace(URL_SCHEME_PATTERN, scheme => scheme.toLowerCase());

	const [, scheme, separator, authority] = match;
	const userInfoEnd = authority.lastIndexOf("@");
	const userInfo = userInfoEnd === -1 ? "" : authority.slice(0, userInfoEnd + 1);
	const hostPort = authority.slice(userInfoEnd + 1);
	let normalizedHostPort = hostPort;

	if (hostPort.startsWith("[")) {
		const hostEnd = hostPort.indexOf("]");

		if (hostEnd !== -1)
			normalizedHostPort = `${hostPort.slice(0, hostEnd + 1).toLowerCase()}${hostPort.slice(hostEnd + 1)}`;
	} else {
		const portStart = hostPort.lastIndexOf(":");
		const hostEnd = portStart === -1 ? hostPort.length : portStart;
		normalizedHostPort = `${hostPort.slice(0, hostEnd).toLowerCase()}${hostPort.slice(hostEnd)}`;
	}

	return `${scheme.toLowerCase()}${separator}${userInfo}${normalizedHostPort}${url.slice(match[0].length)}`;
}

const SPECIAL_URL_PATTERN = /^(about:|chrome:\/\/|chrome-extension:\/\/|devtools:\/\/|edge:\/\/|javascript:|data:|file:|mailto:|tel:|ftp:|ws:|wss:|blob:)/i;

/**
 * 特殊URLや無効なURLを除外する。
 *
 * @param {string} value URL文字列。
 * @returns {boolean} 除外対象なら true。
 */
export function isSpecialUrl(value) {
	const url = value.trim();
	
	if (!url)
		return false;
	
	return SPECIAL_URL_PATTERN.test(url);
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

	try {
		new URL(url);
	} catch (error) {
		return url;
	}

	const fragmentIndex = url.indexOf("#");
	const withFragment = fragmentIndex === -1
		? { base: url, fragment: "" }
		: { base: url.slice(0, fragmentIndex), fragment: url.slice(fragmentIndex) };
	const queryIndex = withFragment.base.indexOf("?");
	const splitUrl = queryIndex === -1
		? { prefix: withFragment.base, query: "" }
		: { prefix: withFragment.base.slice(0, queryIndex), query: withFragment.base.slice(queryIndex) };

	const schemeIndex = splitUrl.prefix.indexOf("://");
	const authorityEnd = schemeIndex === -1
		? -1
		: splitUrl.prefix.indexOf("/", schemeIndex + 3);
	const pathStart = authorityEnd === -1
		? splitUrl.prefix.length
		: authorityEnd;
	const authority = splitUrl.prefix.slice(0, pathStart);
	const path = splitUrl.prefix.slice(pathStart);

	return `${authority}${decodeUrlComponent(path)}${decodeUrlComponent(splitUrl.query)}${decodeUrlComponent(withFragment.fragment)}`;
}

const STRUCTURAL_PERCENT_BYTES = new Set(["23", "3f", "2f", "26", "3d", "5c", "25"]);

/**
 * URL構造を変え得る予約文字を保持したまま、読みやすい文字をデコードする。
 *
 * @param {string} value URLパス・クエリ・フラグメントの一部。
 * @returns {string} 安全にデコードした文字列。
 */
function decodeUrlComponent(value) {
	let result = "";

	for (let index = 0; index < value.length;) {
		if (value[index] !== "%" || !/^[0-9a-f]{2}$/i.test(value.slice(index + 1, index + 3))) {
			result += value[index];
			index++;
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

		try {
			result += decodeURIComponent(encodedRun);
		} catch (error) {
			result += encodedRun;
		}
	}

	return result;
}