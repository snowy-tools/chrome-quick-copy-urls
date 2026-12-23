/**
 * @fileoverview バックグラウンドスクリプト。拡張機能のコマンド要求やポップアップからのメッセージを受け取り、
 * 開いているタブのURL収集、クリップボードコピー処理をまとめて担う。
 * 複数のウィンドウやタブで並行して動作できるよう、操作履歴は操作対象のタブIDごとに管理する。
 */

import { countFormattedRecords, formatUrlList, isEmptyCopyTarget, normalizeLineBreaksToLf } from "../shared/formatter.js";
import { normalizeAndFilterTabs } from "../shared/filter.js";
import { sortTabs } from "../shared/sorter.js";
import { buildCollectedMessage, buildCopiedMessage } from "../shared/messages.js";

/**
 * @typedef {Object} CollectedTab
 * @property {number|null} id タブID。
 * @property {string} title タブタイトル。
 * @property {string} url タブURL。
 */

/**
 * @typedef {Object} ActionStatus
 * @property {boolean} ok 実行が成功したかどうか。
 * @property {string} message 表示用メッセージ。
 */

/**
 * @typedef {Object} PersistedAction
 * @property {string} id アクションを一意に識別するID。
 * @property {string} tabScope タブ収集範囲。
 * @property {string} format 出力フォーマット。
 * @property {boolean} filterBlankUrls 空白URL除去の有無。
 * @property {boolean} filterDuplicateUrls 重複URL除去の有無。
 * @property {boolean} filterSpecialUrls 特殊URL除去の有無。
 * @property {boolean} decodeUrls URLデコードの有無。
 * @property {CollectedTab[]} filteredTabs 出力対象となるタブ（フィルタ適用済み）。
 * @property {CollectedTab[]} collectedTabs 収集範囲に含まれるすべてのタブ（フィルタ未適用）。
 * @property {number} blankCount 収集範囲に含まれていた空文字列URLの件数。
 * @property {string} text 生成した文字列。
 * @property {string} message 表示用メッセージ。
 * @property {boolean} ok 実行結果。
 */

/**
 * @typedef {Object} UserPreferences
 * @property {string} displayMode ポップアップ画面の表示形式。
 * @property {"current"|"highlighted"|"window"|"group"|"all"|"last"} actionButtonTabScope アクションボタン押下時のタブ収集範囲のグローバル設定。
 */

/**
 * @typedef {Object} LastCondition
 * @property {string} format コピーする文字列の出力フォーマット（履歴）。
 * @property {string} tabScope 前回実行時に指定されたタブ収集範囲（履歴）。
 */

/**
 * メモリ上で各タブの処理結果を一時的に保持するキャッシュ。
 * ポップアップが情報を要求した際に最新の状態を返すために使用する。
 * Service Workerが再起動するとMapの内容は失われ、storageには保存しない。
 * @type {Map<number, PersistedAction>}
 */
const actionCache = new Map();

/**
 * @type {UserPreferences}
 */
const DEFAULT_PREFERENCES = {
	displayMode: "detail",
	actionButtonTabScope: "highlighted",
	filterBlankUrls: false,
	filterDuplicateUrls: false,
	duplicateHexCase: false,
	filterSpecialUrls: false,
	decodeUrls: false,
	sortMode: "none",
	reverseMode: false,
	copyEmptyOutput: true,
	usePendingUrl: false,
	formulaMitigation: false,
};

/**
 * @type {LastCondition}
 */
const DEFAULT_LAST_CONDITION = {
	format: "url",
	tabScope: "highlighted",
	filterBlankUrls: false,
	filterDuplicateUrls: false,
	duplicateHexCase: false,
	filterSpecialUrls: false,
	decodeUrls: false,
	sortMode: "none",
	reverseMode: false,
	copyEmptyOutput: true,
	usePendingUrl: false,
	formulaMitigation: false,
};

/**
 * ソートモードを正規化する。
 *
 * @param {unknown} mode 保存値。
 * @returns {"none"|"alphabetic"|"natural"} 正規化済みモード。
 */
function normalizeSortMode(mode) {
	return mode === "alphabetic" || mode === "natural" ? mode : "none";
}

/**
 * コンパクト表示のテキストエリア高さを保存可能な範囲へ正規化する。
 *
 * @param {unknown} value 保存値。
 * @returns {number} 1から20の範囲の高さ。
 */
function normalizeCompactTextareaHeight(value) {
	const height = Number(value);
	return Number.isFinite(height) ? Math.min(20, Math.max(1, height)) : 3.0;
}

/**
 * 収集処理で扱うフィルタ設定を正規化する。
 *
 * @param {{ filterBlankUrls?: boolean, filterDuplicateUrls?: boolean, filterSpecialUrls?: boolean, decodeUrls?: boolean }} [filterOptions] 入力されたフィルタ設定。
 * @returns {{ filterBlankUrls: boolean, filterDuplicateUrls: boolean, filterSpecialUrls: boolean, decodeUrls: boolean }} 正規化済みのフィルタ設定。
 */
function normalizeFilterOptions(filterOptions = {}) {
	return {
		filterBlankUrls: filterOptions.filterBlankUrls ?? false,
		filterDuplicateUrls: filterOptions.filterDuplicateUrls ?? false,
		duplicateHexCase: filterOptions.duplicateHexCase === true,
		filterSpecialUrls: filterOptions.filterSpecialUrls ?? false,
		decodeUrls: filterOptions.decodeUrls ?? false,
		usePendingUrl: filterOptions.usePendingUrl === true,
		formulaMitigation: filterOptions.formulaMitigation === true,
	};
}

/**
 * 初回インストールまたは更新時に、未定義の保存データだけをデフォルト値で補完する。
 * ユーザー設定と前回の動作状態の両方をストレージに確保する。
 *
 * @returns {Promise<void>} 補完完了時に解決する Promise。
 */
async function initializeStorageDefaults() {
	const current = await chrome.storage.local.get(null);
	const normalizedFilters = normalizeFilterOptions(current);
	
	await chrome.storage.local.set({
		displayMode: current.displayMode ?? DEFAULT_PREFERENCES.displayMode,
		duplicateHexCase: current.duplicateHexCase === true,
		copyEmptyOutput: current.copyEmptyOutput !== false,
		usePendingUrl: current.usePendingUrl === true,
		formulaMitigation: current.formulaMitigation === true,
		compactTextareaHeightLines: normalizeCompactTextareaHeight(current.compactTextareaHeightLines),
		actionButtonTabScope: current.actionButtonTabScope
			?? current.actionButtonCollectRange
			?? DEFAULT_PREFERENCES.actionButtonTabScope,
		format: current.format ?? DEFAULT_LAST_CONDITION.format,
		tabScope: current.tabScope ?? current.collectRange ?? DEFAULT_LAST_CONDITION.tabScope,
		...normalizedFilters,
		sortMode: normalizeSortMode(current.sortMode),
		reverseMode: current.reverseMode === true,
	});

	await chrome.storage.local.remove([
		"actionButtonCollectRange",
		"collectRange",
		"titleWhitespaceMode",
		"titleControlCharacterMode",
		"lineBreak",
	]);
}

/**
 * 拡張機能のアクションボタンがクリックされたときに、保存されている設定を用いて
 * URLの収集とコピーを実行し、ポップアップを開く。
 *
 * @param {chrome.tabs.Tab} tab 現在のタブ情報。
 * @returns {Promise<void>} 処理完了時に解決する Promise。
 */
async function onActionClicked(tab) {
	const data = await chrome.storage.local.get({
		...DEFAULT_PREFERENCES,
		...DEFAULT_LAST_CONDITION,
	});
	
	// グローバル設定に従ってタブ収集範囲を決定する
	let tabScope = data.actionButtonTabScope ?? DEFAULT_PREFERENCES.actionButtonTabScope;
	
	if (tabScope === "last")
		tabScope = data.tabScope ?? DEFAULT_LAST_CONDITION.tabScope;
	
	const filterOptions = normalizeFilterOptions(data);
	
	await collectUrls(
		tabScope,
		data.format ?? DEFAULT_LAST_CONDITION.format,
		true,
		tab.id,
		filterOptions,
		normalizeSortMode(data.sortMode),
		data.reverseMode === true,
		data.copyEmptyOutput !== false,
	);
	const popupStatus = await openPopup();
	if (popupStatus !== "failed")
		await recordQuickCopyScope(tabScope);
}

/**
 * Chrome のショートカットから呼ばれた場合に、指定されたタブ収集範囲のURLを収集してコピーし、最後の実行結果を保存する。
 *
 * @param {string} command 実行されたコマンド名。
 * @param {chrome.tabs.Tab} [tab] 実行時にアクティブだったタブ情報。
 * @returns {Promise<void>} 処理完了時に解決する Promise。
 */
async function onCommand(command, tab) {
	const tabScope = commandToTabScope(command);
	
	if (!tabScope)
		// タブ収集範囲が指定されていない場合、何もせず終了する
		return;
	
	// 前回の履歴データを取得・引き継ぐ
	const data = await chrome.storage.local.get({
		...DEFAULT_LAST_CONDITION,
		copyEmptyOutput: true,
		usePendingUrl: false,
		formulaMitigation: false,
	});
	const filterOptions = normalizeFilterOptions(data);
	
	// コマンド実行時の対象タブIDを特定する
	let targetTabId = tab?.id ?? null;
	
	if (!hasValidTabId(targetTabId)) {
		const tabs = await chrome.tabs.query({
			active: true,
			lastFocusedWindow: true,
		});
		
		if (tabs.length > 0)
			targetTabId = tabs[0].id;
	}
	
	await collectUrls(
		tabScope,
		data.format ?? DEFAULT_LAST_CONDITION.format,
		true,
		targetTabId,
		filterOptions,
		normalizeSortMode(data.sortMode),
		data.reverseMode === true,
		data.copyEmptyOutput !== false,
	);
	const popupStatus = await openPopup();
	if (popupStatus !== "failed")
		await recordQuickCopyScope(tabScope);
}

/**
 * ポップアップからの要求を受け取り、必要に応じてレスポンスを返す。
 *
 * @param {{ type?: string, tabScope?: string, format?: string, tabId?: number }} message 受信したメッセージ。
 * @param {unknown} sender 送信元情報。
 * @param {(response?: unknown) => void} sendResponse 応答用コールバック。
 * @returns {boolean | void} 非同期応答を行う場合は true を返す。
 */
function onRuntimeMessage(message, sender, sendResponse) {
	if (message?.type === "get-action-state") {
		const actionState = actionCache.get(message.tabId);
		
		sendResponse(actionState || null);
		
		return false;
	}

	if (message?.type === "copy-text") {
		copyToClipboard(normalizeLineBreaksToLf(message.text))
			.then(sendResponse, error => {
				sendResponse({
					ok: false,
					error: error instanceof Error ? error.message : String(error),
				});
			});

		return true;
	}
	
	if (message?.type !== "collect" && message?.type !== "collect-and-copy")
		return false;
	
	const shouldCopy = message.type === "collect-and-copy";
	
	collectUrls(
		message.tabScope,
		message.format,
		shouldCopy,
		message.tabId,
		{
			filterBlankUrls: message.filterBlankUrls,
			filterDuplicateUrls: message.filterDuplicateUrls,
			duplicateHexCase: message.duplicateHexCase,
			filterSpecialUrls: message.filterSpecialUrls,
			decodeUrls: message.decodeUrls,
			usePendingUrl: message.usePendingUrl,
			formulaMitigation: message.formulaMitigation,
		},
		normalizeSortMode(message.sortMode),
		message.reverseMode === true,
		message.copyEmptyOutput !== false,
	).then(sendResponse, (error) => {
		sendResponse({
			ok: false,
			message: error instanceof Error ? error.message : String(error),
			count: 0,
			filteredTabs: [],
			collectedTabs: [],
			sortMode: normalizeSortMode(message.sortMode),
			reverseMode: message.reverseMode === true,
			text: "",
			id: crypto.randomUUID(),
		});
	});
	
	return true;
}

/**
 * URL の収集を行い、動作履歴を対象タブIDに紐付けてキャッシュに記録する。
 *
 * @param {string} tabScope タブ収集範囲。
 * @param {string} format 文字列出力フォーマット。
 * @param {boolean} copy コピーを行うかどうか。
 * @param {number|null} targetTabId 処理対象とするタブID。
 * @param {Object} filterOptions URLのフィルタリング条件。
 * @returns {Promise<{ ok: boolean, message: string, count: number, tabs: CollectedTab[], text: string, id: string }>} 実行結果。
 */
async function collectUrls(tabScope, format, copy = false, targetTabId = null, filterOptions = {}, sortMode = "none", reverseMode = false, copyEmptyOutput = true) {
	const normalizedScope = typeof tabScope === "string" && tabScope === "same-group"
		? "group"
		: tabScope;
	const filterSettings = normalizeFilterOptions(filterOptions);
	sortMode = normalizeSortMode(sortMode);
	const { filterBlankUrls, filterDuplicateUrls, duplicateHexCase, filterSpecialUrls, decodeUrls, usePendingUrl, formulaMitigation } = filterSettings;
	
	try {
		if (typeof tabScope !== "string" || typeof format !== "string")
			throw new Error("Invalid collection parameters.");
		
		// 次回の実行時に状態を引き継ぐため、今回使用したパラメータを記録する。
		// Quick copyのscopeはポップアップ表示後に記録する。
		const storageUpdate = {
			format,
			...filterSettings,
			sortMode,
			reverseMode,
		};
		if (!copy)
			storageUpdate.tabScope = normalizedScope;
		await chrome.storage.local.set(storageUpdate);
		
		let isSuccess = true;
		let message = null;
		
		// URLリストを収集し、テキストに変換
		const data = await collectTabs(normalizedScope, targetTabId, format, {
			filterBlankUrls,
			filterDuplicateUrls,
			duplicateHexCase,
			filterSpecialUrls,
			decodeUrls,
			usePendingUrl,
			formulaMitigation,
		});
		let processedTabs = sortTabs(data.filteredTabs, sortMode, format);
		if (reverseMode)
			processedTabs = [...processedTabs].reverse();
		const text = formatUrlList(processedTabs, format, formulaMitigation);
		
		const actionState = {
			id: crypto.randomUUID(),
			tabScope: normalizedScope,
			format,
			filterBlankUrls,
			filterDuplicateUrls,
			duplicateHexCase,
			filterSpecialUrls,
			decodeUrls,
			sortMode,
			reverseMode,
			copyEmptyOutput,
			usePendingUrl,
			formulaMitigation,
			filteredTabs: data.filteredTabs,
			collectedTabs: data.collectedTabs,
			blankCount: data.blankCount,
			text,
			ok: true,
			message: "",
		};
		
		if (copy) {
			if (isEmptyCopyTarget(text) && !copyEmptyOutput) {
				isSuccess = false;
				message = "Empty output was not copied.";
				actionState.ok = false;
				actionState.message = message;
			} else {
				// コピーを実行する
				const copyResult = await copyToClipboard(normalizeLineBreaksToLf(text));
				
				isSuccess = copyResult.ok;
				message = isSuccess
					? buildCopiedMessage(countFormattedRecords(text, format), { blankCount: data.blankCount, filterBlankUrls })
					: (copyResult.error || "Copy failed.");
				
				actionState.ok = isSuccess;
				actionState.message = message;
			}
		} else {
			message = buildCollectedMessage(data.filteredTabs.length, { blankCount: data.blankCount, filterBlankUrls });
			actionState.message = message;
		}
		
		if (hasValidTabId(targetTabId))
			cacheAndNotifyActionState(targetTabId, actionState);
		
		// ポップアップのメッセージ呼び出しに対する応答データを返す
		return {
			ok: isSuccess,
			message,
			count: data.filteredTabs.length,
			filteredTabs: data.filteredTabs,
			collectedTabs: data.collectedTabs,
			blankCount: data.blankCount,
			sortMode,
			reverseMode,
			usePendingUrl,
			text,
			id: actionState.id,
		};
	} catch (error) {
		return await handleCollectionError(normalizedScope, format, error, targetTabId);
	}
}

/**
 * 指定されたタブ収集範囲のタブを正規化して、URL一覧として扱いやすい形に整形する。
 * 対象タブIDが指定された場合は、そのタブ自身または属するウィンドウを基準とする。
 *
 * @param {"current" | "highlighted" | "window" | "group" | "all"} tabScope タブ収集範囲。
 * @param {number|null} targetTabId 基準とするタブID。
 * @param {string} format 出力フォーマット。
 * @param {Object} filterOptions URLのフィルタリング条件。
 * @returns {Promise<{ filteredTabs: CollectedTab[], collectedTabs: CollectedTab[] }>} 正規化済みのタブ一覧。
 */
async function collectTabs(tabScope, targetTabId, format, filterOptions = {}) {
	const normalizedScope = tabScope === "same-group" ? "group" : tabScope;
	const { filterBlankUrls, filterDuplicateUrls, duplicateHexCase, filterSpecialUrls, decodeUrls, usePendingUrl } = normalizeFilterOptions(filterOptions);
	let tabs;
	let targetTab = null;
	
	if (targetTabId !== null && targetTabId !== undefined) {
		try {
			targetTab = await chrome.tabs.get(targetTabId);
		} catch (error) {
			// タブが既に閉じられている等の理由で取得できない場合はフォールバックとして無視する
			targetTab = null;
		}
	}
	
	if (normalizedScope === "current") {
		if (targetTab) {
			tabs = [targetTab];
		} else {
			const result = await chrome.tabs.query({
				active: true,
				lastFocusedWindow: true,
			});
			
			tabs = result.slice(0, 1);
		}
	} else if (normalizedScope === "highlighted") {
		const queryOptions = { highlighted: true };
		
		if (targetTab)
			queryOptions.windowId = targetTab.windowId;
		else
			queryOptions.currentWindow = true;
		
		tabs = await chrome.tabs.query(queryOptions);
	} else if (normalizedScope === "window") {
		const queryOptions = {};
		
		if (targetTab)
			queryOptions.windowId = targetTab.windowId;
		else
			queryOptions.currentWindow = true;
		
		tabs = await chrome.tabs.query(queryOptions);
	} else if (normalizedScope === "group") {
		const currentTab = targetTab ?? (await chrome.tabs.query({
			active: true,
			lastFocusedWindow: true,
		})).at(0) ?? null;
		
		if (!currentTab) {
			tabs = [];
		} else if ((currentTab.groupId ?? -1) === -1) {
			tabs = [currentTab];
		} else {
			// Chrome APIにフィルタリングを委譲することでパフォーマンスを向上させる
			tabs = await chrome.tabs.query({
				groupId: currentTab.groupId,
			});
		}
	} else if (normalizedScope === "all") {
		tabs = await chrome.tabs.query({});
	} else {
		throw new Error(`Unknown tab scope: ${normalizedScope}`);
	}
	
	const normalizedTabs = normalizeAndFilterTabs(tabs, {
		filterBlankUrls,
		filterDuplicateUrls,
		filterSpecialUrls,
		decodeUrls,
		preserveUrls: format === "url",
		usePendingUrl,
		duplicateHexCase,
	});
	
	const collectedTabs = tabs.map((tab) => {
		const tabUrl = typeof tab.url === "string" ? tab.url : "";
		const url = usePendingUrl && tabUrl === ""
			? (typeof tab.pendingUrl === "string" ? tab.pendingUrl : "")
			: tabUrl;

		return {
			id: tab.id ?? null,
			title: tab.title ?? "",
			url,
		};
	});
	
	// フィルタ設定によらず、収集範囲内に空文字列URLが何件あったかを数える
	const blankCount = collectedTabs.filter((tab) => tab.url === "").length;
	
	return {
		collectedTabs,
		filteredTabs: normalizedTabs,
		blankCount,
	};
}

/**
 * オフスクリーンドキュメント経由でクリップボードにコピーを依頼する。
 *
 * @param {string} text コピー対象の文字列。
 * @returns {Promise<{ ok: boolean, error?: string }>} コピー結果。
 */
async function copyToClipboard(text) {
	try {
		// オフスクリーンにテキストコピーを依頼する
		await ensureOffscreenDocument();
		const response = await chrome.runtime.sendMessage({
			type: "offscreen-copy",
			text,
		});
		
		if (response?.ok) {
			return {
				ok: true,
			};
		}
		
		return {
			ok: false,
			error: response?.error || "Copy failed.",
		};
	} catch (error) {
		return {
			ok: false,
			error: `Clipboard copy failed: ${error instanceof Error ? error.message : String(error)}`,
		};
	}
}

/**
 * クリップボード利用に必要なオフスクリーンドキュメントが存在することを確認する。
 *
 * @returns {Promise<void>} 作成完了時に解決する Promise。
 */
async function ensureOffscreenDocument() {
	const offscreenUrl = chrome.runtime.getURL("src/offscreen/offscreen.html");
	
	const contexts = await chrome.runtime.getContexts({
		contextTypes: ["OFFSCREEN_DOCUMENT"],
		documentUrls: [offscreenUrl],
	});
	
	if (contexts.length > 0)
		return;
	
	await chrome.offscreen.createDocument({
		url: "src/offscreen/offscreen.html",
		reasons: ["CLIPBOARD"],
		justification: "Copy collected tab URLs to the system clipboard.",
	});
}

/**
 * タブIDとして扱えるかどうかを判定する。
 * `0` は有効なタブIDであるため、null/undefined だけでなく `NaN` も弾く。
 *
 * @param {number | null | undefined} tabId 判定対象のタブID。
 * @returns {boolean} 有効なタブIDなら true。
 */
function hasValidTabId(tabId) {
	return typeof tabId === "number" && Number.isFinite(tabId);
}

/**
 * 処理結果をキャッシュに保存し、現在開いているポップアップへ状態の更新を通知する。
 * ポップアップがバックグラウンドでの処理進行をリアルタイムに反映できるようにするために用いる。
 *
 * @param {number} tabId 対象とするタブID。
 * @param {PersistedAction} actionState 通知するアクションデータ。
 */
function cacheAndNotifyActionState(tabId, actionState) {
	actionCache.set(tabId, actionState);
	
	chrome.runtime.sendMessage({
		type: "action-state-updated",
		tabId,
		actionState,
	}).catch(() => {
		// ポップアップが閉じられているなど、受信者が存在しない場合に発生する例外を無視する
	});
}

/**
 * 収集処理時の例外発生に伴うエラー情報をキャッシュし、応答用オブジェクトを作成する。
 *
 * @param {string} tabScope タブ収集範囲。
 * @param {string} format フォーマット。
 * @param {unknown} error 発生したエラー。
 * @param {number|null} targetTabId 対象とするタブID。
 * @returns {Promise<{ ok: false, message: string, count: 0, tabs: [], text: "", id: string }>} エラー結果情報。
 */
async function handleCollectionError(tabScope, format, error, targetTabId) {
	const message = error instanceof Error
		? error.message
		: String(error);
	
	const id = crypto.randomUUID();
	
	// PersistedAction として期待されるフィールド名に合わせる
	const actionState = {
		id,
		tabScope,
		format,
		filteredTabs: [],
		collectedTabs: [],
		blankCount: 0,
		text: "",
		ok: false,
		message: `URL retrieval failed: ${message}`,
	};
	
	if (hasValidTabId(targetTabId))
		cacheAndNotifyActionState(targetTabId, actionState);
	
	return {
		ok: false,
		message,
		count: 0,
		filteredTabs: [],
		collectedTabs: [],
		blankCount: 0,
		text: "",
		id,
	};
}

/**
 * Chrome コマンド名から対象のタブ収集範囲へ変換する。
 *
 * @param {string} command 実行されたショートカット名。
 * @returns {"current" | "highlighted" | "window" | "group" | "all" | null} 変換後のタブ収集範囲。
 */
function commandToTabScope(command) {
	const commandMap = {
		"copy-current-tab": "current",
		"copy-highlighted-tabs": "highlighted",
		"copy-window-tabs": "window",
		"copy-group-tabs": "group",
		"copy-all-tabs": "all",
	};
	
	return commandMap[command] || null;
}

/**
 * コマンド実行後に必要な場合のみ、ポップアップ画面を開く。
 * 動的にポップアップを割り当てて表示後、割り当てを解除することで
 * 次回以降も onClicked イベントを確実に発火させる。
 *
 * @returns {Promise<"displayed"|"already-open"|"failed">} ポップアップの表示結果。
 */
async function openPopup() {
	if (chrome.action.openPopup) {
		try {
			await chrome.action.setPopup({
				popup: "src/popup/popup.html",
			});
			await chrome.action.openPopup();
			return "displayed";
		} catch (error) {
			const message = error instanceof Error ? error.message : String(error);

			// ポップアップが既に開いている場合はruntime通知で結果が更新される。
			if (/Could not find an active browser window/i.test(message))
				return "already-open";
			else
				console.warn("Could not open popup:", error);
			return "failed";
		} finally {
			// 次回以降の onClicked を確実に発火させるための割り当て解除
			await chrome.action.setPopup({
				popup: "",
			});
		}
	}
	return "failed";
}

/**
 * Quick copyで使用したscopeをポップアップ表示または更新に成功した場合だけ保存する。
 *
 * @param {string} tabScope Quick copyで使用したタブ収集範囲。
 * @returns {Promise<void>} 保存完了時に解決する Promise。
 */
async function recordQuickCopyScope(tabScope) {
	await chrome.storage.local.set({
		tabScope,
	});
}

/**
 * タブが閉じられた際にキャッシュを破棄する。
 * メモリリークを防止し、不要な状態データが残り続けるのを防ぐ。
 *
 * @param {number} tabId 閉じられたタブのID。
 */
function onTabRemoved(tabId) {
	actionCache.delete(tabId);
}

/* イベント登録 */
chrome.runtime.onInstalled.addListener(initializeStorageDefaults);
chrome.runtime.onStartup.addListener(initializeStorageDefaults);
chrome.action.onClicked.addListener(onActionClicked);
chrome.commands.onCommand.addListener(onCommand);
chrome.runtime.onMessage.addListener(onRuntimeMessage);
chrome.tabs.onRemoved.addListener(onTabRemoved);