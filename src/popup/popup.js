/**
 * @fileoverview ポップアップ画面のUI状態を管理する。
 * 保存済み動作条件、自身が属するタブの直近のアクション結果、表示モードを統合し、
 * 収集したURLの一覧やコピー状態を表示する。
 */

import { formatUrlList } from "../shared/formatter.js";
import { normalizeAndFilterTabs } from "../shared/filter.js";
import { sortTabs } from "../shared/sorter.js";
import {
	buildFilteredMessage,
	buildFormattedMessage,
	buildCopiedMessage,
	buildCollectedSummaryText,
} from "../shared/messages.js";

/**
 * @typedef {Object} TabEntry
 * @property {number|null} id タブID。
 * @property {string} title タブタイトル。
 * @property {string} url タブURL。
 */

/**
 * @typedef {Object} ActionState
 * @property {TabEntry[]} tabs 収集済みタブ一覧。
 * @property {string} tabScope タブ収集範囲。
 * @property {string} format 出力フォーマット。
 * @property {"detail" | "compact"} displayMode 表示モード。
 * @property {number|null} tabId ポップアップが表示されているタブのID。
 * @property {number} blankCount 収集結果に含まれていた空文字列URLの件数。
 */

/**
 * @type {ActionState}
 */
const state = {
	collectedTabs: [],
	filteredTabs: [],
	tabScope: "highlighted",
	format: "url",
	displayMode: "compact",
	tabId: null,
	blankCount: 0,
	filterBlankUrls: true,
	filterDuplicateUrls: false,
	filterSpecialUrls: false,
	decodeUrls: false,
	sortMode: "none",
	reverseMode: false,
	titleControlCharacterMode: "replace-with-space",
	dirty: false,
	compactTextareaHeightLines: 3.0,
};

const FILTER_CHECKBOX_NAMES = [
	"filterBlankUrls",
	"filterDuplicateUrls",
	"filterSpecialUrls",
];

/**
 * タイトル内の制御文字処理モードを正規化する。
 *
 * @param {unknown} mode 保存値。
 * @returns {"preserve"|"replace-with-space"|"escape-with-backslashes"} 正規化済みモード。
 */
function normalizeTitleControlCharacterMode(mode) {
	if (mode === "preserve")
		return "preserve";
	if (mode === "escape" || mode === "escape-with-backslashes")
		return "escape-with-backslashes";
	return "replace-with-space";
}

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
 * フィルタ設定を state に対して同期する。
 *
 * @param {{ filterBlankUrls?: boolean, filterDuplicateUrls?: boolean, filterSpecialUrls?: boolean, decodeUrls?: boolean }} [filterOptions] 反映する設定。
 */
function syncFilterState(filterOptions = {}) {
	state.filterBlankUrls = filterOptions.filterBlankUrls ?? state.filterBlankUrls;
	state.filterDuplicateUrls = filterOptions.filterDuplicateUrls ?? state.filterDuplicateUrls;
	state.filterSpecialUrls = filterOptions.filterSpecialUrls ?? state.filterSpecialUrls;
	state.decodeUrls = filterOptions.decodeUrls ?? state.decodeUrls;
	
	for (const name of FILTER_CHECKBOX_NAMES) {
		const checkbox = document.querySelector(`input[name="${name}"]`);
		if (checkbox)
			checkbox.checked = state[name];
	}
	
	const decodeCheckbox = document.querySelector('input[name="decodeUrls"]');
	if (decodeCheckbox)
		decodeCheckbox.checked = state.decodeUrls;
}

/**
 * DOM要素の参照を保持するオブジェクト。
 */
const elements = {
	tabScopeSelect: /** @type {HTMLFieldSetElement|null} */ null,
	formatSelect: /** @type {HTMLFieldSetElement|null} */ null,
	filterSelect: /** @type {HTMLFieldSetElement|null} */ null,
	decodeSelect: /** @type {HTMLFieldSetElement|null} */ null,
	titleControlCharacterSelect: /** @type {HTMLSelectElement|null} */ null,
	sortMenuButton: /** @type {HTMLButtonElement|null} */ null,
	sortModeMenu: /** @type {HTMLElement|null} */ null,
	sortModeIcon: /** @type {HTMLImageElement|null} */ null,
	urlList: /** @type {HTMLTextAreaElement|null} */ null,
	statusLabel: /** @type {HTMLElement|null} */ null,
	detailControls: /** @type {HTMLElement|null} */ null,
	modeButton: /** @type {HTMLButtonElement|null} */ null,
	settingsButton: /** @type {HTMLButtonElement|null} */ null,
	refreshButton: /** @type {HTMLButtonElement|null} */ null,
	copyButton: /** @type {HTMLButtonElement|null} */ null,
	reverseButton: /** @type {HTMLButtonElement|null} */ null,
	reverseModeIcon: /** @type {HTMLImageElement|null} */ null,
	nonWebUrlHintButton: /** @type {HTMLButtonElement|null} */ null,
	nonWebUrlHint: /** @type {HTMLElement|null} */ null,
	decodeUrlHintButton: /** @type {HTMLButtonElement|null} */ null,
	decodeUrlHint: /** @type {HTMLElement|null} */ null,
	titleWhitespaceHintButton: /** @type {HTMLButtonElement|null} */ null,
	titleWhitespaceHint: /** @type {HTMLElement|null} */ null,
	compactDirtyEditNotice: /** @type {HTMLElement|null} */ null,
	detailDirtyEditNotice: /** @type {HTMLElement|null} */ null,
	resetEditedTextButtons: /** @type {NodeListOf<HTMLButtonElement>|null} */ null,
};

let nonWebUrlHintPinned = false;
let decodeUrlHintPinned = false;
let titleWhitespaceHintPinned = false;

function bindDomElements() {
	// Fetch DOM elements after DOMContentLoaded
	elements.tabScopeSelect = /** @type {HTMLFieldSetElement|null} */ document.getElementById("tabScopeSelect");
	elements.formatSelect = /** @type {HTMLFieldSetElement|null} */ document.getElementById("formatSelect");
	elements.filterSelect = /** @type {HTMLFieldSetElement|null} */ document.getElementById("filterSelect");
	elements.decodeSelect = /** @type {HTMLFieldSetElement|null} */ document.getElementById("decodeSelect");
	elements.titleControlCharacterSelect = /** @type {HTMLSelectElement|null} */ document.getElementById("titleControlCharacterMode");
	elements.sortMenuButton = /** @type {HTMLButtonElement|null} */ document.getElementById("sortMenuButton");
	elements.sortModeMenu = /** @type {HTMLElement|null} */ document.getElementById("sortModeMenu");
	elements.sortModeIcon = /** @type {HTMLImageElement|null} */ document.getElementById("sortModeIcon");
	elements.urlList = /** @type {HTMLTextAreaElement|null} */ document.getElementById("urlList");
	elements.statusLabel = /** @type {HTMLElement|null} */ document.getElementById("statusLabel");
	elements.detailControls = /** @type {HTMLElement|null} */ document.getElementById("detailControls");
	elements.modeButton = /** @type {HTMLButtonElement|null} */ document.getElementById("modeButton");
	elements.settingsButton = /** @type {HTMLButtonElement|null} */ document.getElementById("settingsButton");
	elements.refreshButton = /** @type {HTMLButtonElement|null} */ document.getElementById("refreshButton");
	elements.copyButton = /** @type {HTMLButtonElement|null} */ document.getElementById("copyButton");
	elements.reverseButton = /** @type {HTMLButtonElement|null} */ document.getElementById("reverseButton");
	elements.reverseModeIcon = /** @type {HTMLImageElement|null} */ document.getElementById("reverseModeIcon");
	elements.nonWebUrlHintButton = /** @type {HTMLButtonElement|null} */ document.getElementById("nonWebUrlHintButton");
	elements.nonWebUrlHint = /** @type {HTMLElement|null} */ document.getElementById("nonWebUrlHint");
	elements.decodeUrlHintButton = /** @type {HTMLButtonElement|null} */ document.getElementById("decodeUrlHintButton");
	elements.decodeUrlHint = /** @type {HTMLElement|null} */ document.getElementById("decodeUrlHint");
	elements.titleWhitespaceHintButton = /** @type {HTMLButtonElement|null} */ document.getElementById("titleWhitespaceHintButton");
	elements.titleWhitespaceHint = /** @type {HTMLElement|null} */ document.getElementById("titleWhitespaceHint");
	elements.compactDirtyEditNotice = /** @type {HTMLElement|null} */ document.getElementById("compactDirtyEditNotice");
	elements.detailDirtyEditNotice = /** @type {HTMLElement|null} */ document.getElementById("detailDirtyEditNotice");
	elements.resetEditedTextButtons = document.querySelectorAll(".reset-edited-text-button");
	
	// Register event listeners if elements exist
	if (elements.tabScopeSelect)
		elements.tabScopeSelect.addEventListener("change", onTabScopeSelectChanged);
	if (elements.formatSelect)
		elements.formatSelect.addEventListener("change", onFormatSelectChanged);
	if (elements.filterSelect)
		elements.filterSelect.addEventListener("change", onFilterSelectChanged);
	if (elements.decodeSelect)
		elements.decodeSelect.addEventListener("change", onDecodeSelectChanged);
	if (elements.titleControlCharacterSelect)
		elements.titleControlCharacterSelect.addEventListener("change", onTitleControlCharacterModeChanged);
	if (elements.sortModeMenu) {
		elements.sortModeMenu.addEventListener("change", onSortSelectChanged);
		elements.sortModeMenu.addEventListener("toggle", onSortModeMenuToggled);
		elements.sortModeMenu.addEventListener("focusout", onSortModeMenuFocusOut);
		elements.sortModeMenu.addEventListener("keydown", onSortModeMenuKeyDown);
	}
	if (elements.sortMenuButton)
		elements.sortMenuButton.addEventListener("click", onSortMenuButtonClicked);
	if (elements.sortMenuButton)
		elements.sortMenuButton.addEventListener("keydown", onSortMenuButtonKeyDown);
	if (elements.refreshButton)
		elements.refreshButton.addEventListener("click", onRefreshButtonClicked);
	if (elements.copyButton)
		elements.copyButton.addEventListener("click", onCopyButtonClicked);
	if (elements.modeButton)
		elements.modeButton.addEventListener("click", onModeButtonToggled);
	if (elements.settingsButton)
		elements.settingsButton.addEventListener("click", onSettingsButtonClicked);
	if (elements.reverseButton)
		elements.reverseButton.addEventListener("click", onReverseButtonClicked);
	if (elements.urlList)
		elements.urlList.addEventListener("input", onUrlListChanged);
	for (const resetButton of elements.resetEditedTextButtons)
		resetButton.addEventListener("click", onResetEditedTextButtonClicked);
	if (elements.nonWebUrlHintButton) {
		elements.nonWebUrlHintButton.addEventListener("mouseenter", onNonWebUrlHintHovered);
		elements.nonWebUrlHintButton.addEventListener("mouseleave", onNonWebUrlHintUnhovered);
		elements.nonWebUrlHintButton.addEventListener("focusout", onNonWebUrlHintUnfocused);
		elements.nonWebUrlHintButton.addEventListener("click", onNonWebUrlHintToggled);
	}
	if (elements.nonWebUrlHint)
		elements.nonWebUrlHint.addEventListener("toggle", onNonWebUrlHintPopoverToggled);
	if (elements.decodeUrlHintButton) {
		elements.decodeUrlHintButton.addEventListener("mouseenter", onDecodeUrlHintHovered);
		elements.decodeUrlHintButton.addEventListener("mouseleave", onDecodeUrlHintUnhovered);
		elements.decodeUrlHintButton.addEventListener("focusout", onDecodeUrlHintUnfocused);
		elements.decodeUrlHintButton.addEventListener("click", onDecodeUrlHintToggled);
	}
	if (elements.decodeUrlHint)
		elements.decodeUrlHint.addEventListener("toggle", onDecodeUrlHintPopoverToggled);
	if (elements.titleWhitespaceHintButton) {
		elements.titleWhitespaceHintButton.addEventListener("mouseenter", onTitleWhitespaceHintHovered);
		elements.titleWhitespaceHintButton.addEventListener("mouseleave", onTitleWhitespaceHintUnhovered);
		elements.titleWhitespaceHintButton.addEventListener("focusout", onTitleWhitespaceHintUnfocused);
		elements.titleWhitespaceHintButton.addEventListener("click", onTitleWhitespaceHintToggled);
	}
	if (elements.titleWhitespaceHint)
		elements.titleWhitespaceHint.addEventListener("toggle", onTitleWhitespaceHintPopoverToggled);
	
	// Listen for runtime messages to update UI
	chrome.runtime.onMessage.addListener(onRuntimeMessage);
}

/**
 * 非Web URLフィルターの説明ポップオーバーを表示する。
 */
function onNonWebUrlHintHovered(event) {
	if (!nonWebUrlHintPinned)
		showNonWebUrlHint(event);
}

function onNonWebUrlHintUnhovered() {
	hideNonWebUrlHint();
}

function onNonWebUrlHintUnfocused() {
	hideNonWebUrlHint();
}

function onNonWebUrlHintToggled(event) {
	nonWebUrlHintPinned = !nonWebUrlHintPinned;
	
	if (nonWebUrlHintPinned)
		showNonWebUrlHint(event);
	else
		hideNonWebUrlHint();
}

function onNonWebUrlHintPopoverToggled(event) {
	if (event.newState === "closed") {
		nonWebUrlHintPinned = false;
		elements.nonWebUrlHintButton?.setAttribute("aria-expanded", "false");
		return;
	}
	
	elements.nonWebUrlHintButton?.setAttribute("aria-expanded", "true");
}

function showNonWebUrlHint(event) {
	showHint(event, elements.nonWebUrlHintButton, elements.nonWebUrlHint);
}

function hideNonWebUrlHint() {
	nonWebUrlHintPinned = false;
	hideHint(elements.nonWebUrlHintButton, elements.nonWebUrlHint);
}

function onDecodeUrlHintHovered(event) {
	if (!decodeUrlHintPinned)
		showDecodeUrlHint(event);
}

function onDecodeUrlHintUnhovered() {
	hideDecodeUrlHint();
}

function onDecodeUrlHintUnfocused() {
	hideDecodeUrlHint();
}

function onDecodeUrlHintToggled(event) {
	decodeUrlHintPinned = !decodeUrlHintPinned;
	
	if (decodeUrlHintPinned)
		showDecodeUrlHint(event);
	else
		hideDecodeUrlHint();
}

function onDecodeUrlHintPopoverToggled(event) {
	if (event.newState === "closed") {
		decodeUrlHintPinned = false;
		elements.decodeUrlHintButton?.setAttribute("aria-expanded", "false");
		return;
	}
	
	elements.decodeUrlHintButton?.setAttribute("aria-expanded", "true");
}

function showDecodeUrlHint(event) {
	showHint(event, elements.decodeUrlHintButton, elements.decodeUrlHint);
}

function hideDecodeUrlHint() {
	decodeUrlHintPinned = false;
	hideHint(elements.decodeUrlHintButton, elements.decodeUrlHint);
}

function onTitleWhitespaceHintHovered(event) {
	if (!titleWhitespaceHintPinned)
		showTitleWhitespaceHint(event);
}

function onTitleWhitespaceHintUnhovered() {
	hideTitleWhitespaceHint();
}

function onTitleWhitespaceHintUnfocused() {
	hideTitleWhitespaceHint();
}

function onTitleWhitespaceHintToggled(event) {
	titleWhitespaceHintPinned = !titleWhitespaceHintPinned;
	if (titleWhitespaceHintPinned)
		showTitleWhitespaceHint(event);
	else
		hideTitleWhitespaceHint();
}

function onTitleWhitespaceHintPopoverToggled(event) {
	if (event.newState === "closed") {
		titleWhitespaceHintPinned = false;
		elements.titleWhitespaceHintButton?.setAttribute("aria-expanded", "false");
		return;
	}
	elements.titleWhitespaceHintButton?.setAttribute("aria-expanded", "true");
}

function showTitleWhitespaceHint(event) {
	showHint(event, elements.titleWhitespaceHintButton, elements.titleWhitespaceHint);
}

function hideTitleWhitespaceHint() {
	titleWhitespaceHintPinned = false;
	hideHint(elements.titleWhitespaceHintButton, elements.titleWhitespaceHint);
}

function showHint(event, button, popover) {
	if (!popover || !button)
		return;
	
	if (typeof popover.showPopover === "function") {
		if (!popover.matches(":popover-open")) {
			const gap = 12;
			const buttonRect = button.getBoundingClientRect();
			const pointerTriggered = event instanceof MouseEvent
				&& event.type === "mouseenter";
			const anchorX = pointerTriggered ? event.clientX : buttonRect.right;
			const anchorY = pointerTriggered ? event.clientY : buttonRect.bottom;
			
			popover.style.left = `${anchorX + gap}px`;
			popover.style.top = `${anchorY + gap}px`;
			popover.showPopover();
			
			const popoverRect = popover.getBoundingClientRect();
			let left = anchorX + gap;
			let top = anchorY + gap;
			
			if (left + popoverRect.width > window.innerWidth - gap)
				left = anchorX - popoverRect.width - gap;
			if (top + popoverRect.height > window.innerHeight - gap)
				top = anchorY - popoverRect.height - gap;
			
			left = Math.max(gap, Math.min(left, window.innerWidth - popoverRect.width - gap));
			top = Math.max(gap, Math.min(top, window.innerHeight - popoverRect.height - gap));
			popover.style.left = `${left}px`;
			popover.style.top = `${top}px`;
		}
		
		button.setAttribute("aria-expanded", "true");
	}
}

function hideHint(button, popover) {
	if (!popover || !button)
		return;
	
	if (typeof popover.hidePopover === "function") {
		if (popover.matches(":popover-open"))
			popover.hidePopover();
		
		button.setAttribute("aria-expanded", "false");
	}
}

/**
 * ポップアップが読み込まれた直後に初期化を行う。
 * DOMContentLoaded イベント発生時に各種セットアップを開始する。
 *
 * @param {Event} event DOMContentLoaded イベント。
 */
function onInitialLoaded(event) {
	initialize();
}

/**
 * 自身が属するタブのIDを取得し、バックグラウンドから関連するアクション結果を
 * 取得して UI を初期化する。
 *
 * @returns {Promise<void>} 初期化完了時に解決する Promise。
 */
async function initialize() {
	const data = await getStoredData();
	
	const displayMode = data.displayMode;
	state.displayMode = displayMode;
	state.compactTextareaHeightLines = data.compactTextareaHeightLines;
	state.sortMode = normalizeSortMode(data.sortMode);
	state.reverseMode = data.reverseMode === true;
	state.titleControlCharacterMode = normalizeTitleControlCharacterMode(
		data.titleControlCharacterMode ?? data.titleWhitespaceMode,
	);
	if (elements.titleControlCharacterSelect)
		elements.titleControlCharacterSelect.value = state.titleControlCharacterMode;
	syncFilterState(data);
	
	// Bind DOM elements and register UI event listeners now that DOM is ready
	bindDomElements();
	setDirtyState(false);
	updateSortModeUi();
	updateReverseModeUi();
	applyDisplayMode(displayMode);
	
	// ポップアップが存在するウィンドウのアクティブタブを取得する
	const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
	
	state.tabId = tabs.length > 0 ? tabs[0].id : null;
	
	// バックグラウンドプロセスに現在タブのアクション実行結果を問い合わせる
	const tabAction = await chrome.runtime.sendMessage({
		type: "get-action-state",
		tabId: state.tabId,
	});
	
	if (tabAction) {
		loadStateFromAction(tabAction);
	} else {
		// 処理中のタブ切り替えなどの特殊な理由でデータが存在しない場合、
		// 意図しない対象の自動収集を防ぐためにエラー状態とする
		showStatus({
			ok: false,
			message: "No collection data found for this tab.",
		});
	}
}

/**
 * 現在のタブ収集範囲とフォーマットに基づいて URL を再生成する。
 * 対象となるアクティブタブ等の判定基準として、現在のタブIDを含めて要求する。
 *
 * @returns {Promise<void>} 再生成完了時に解決する Promise。
 */
async function executeUrlCollection() {
	clearStatusLabels();
	
	try {
		const response = await chrome.runtime.sendMessage({
			type: "collect",
			tabScope: state.tabScope,
			format: state.format,
			tabId: state.tabId,
			filterBlankUrls: state.filterBlankUrls,
			filterDuplicateUrls: state.filterDuplicateUrls,
			filterSpecialUrls: state.filterSpecialUrls,
			decodeUrls: state.decodeUrls,
			titleControlCharacterMode: state.titleControlCharacterMode,
			sortMode: state.sortMode,
			reverseMode: state.reverseMode,
		});
		
		state.filteredTabs = response?.filteredTabs ?? [];
		state.collectedTabs = response?.collectedTabs ?? state.filteredTabs;
		state.blankCount = response?.blankCount ?? 0;
		state.sortMode = normalizeSortMode(response?.sortMode ?? state.sortMode);
		state.reverseMode = response?.reverseMode === true;
		updateSortModeUi();
		updateReverseModeUi();
		
		if (elements.urlList)
			elements.urlList.value = response?.text ?? "";
		setDirtyState(false);
		
		if (response?.ok) {
			showStatus({
				ok: true,
				message: response.message,
				count: response.count,
			});
		} else {
			showStatus({
				ok: false,
				message: response?.message || "URL retrieval failed.",
				count: response?.count ?? 0,
			});
		}
	} catch (error) {
		showStatus({
			ok: false,
			message: "URL retrieval failed.",
		});
	}
}

/**
 * 前回の動作状態や表示モードをストレージから取得する。
 * UIの初期表示やデータ復元のベースとして使用する。
 *
 * @returns {Promise<Object>} ストレージから復元した値。
 */
async function getStoredData() {
	const stored = await chrome.storage.local.get(null);
	
	return {
		displayMode: stored.displayMode ?? "compact",
		format: stored.format ?? "url",
		tabScope: stored.tabScope ?? stored.collectRange ?? "highlighted",
		filterBlankUrls: stored.filterBlankUrls ?? true,
		filterDuplicateUrls: stored.filterDuplicateUrls ?? false,
		filterSpecialUrls: stored.filterSpecialUrls ?? false,
		decodeUrls: stored.decodeUrls ?? false,
		sortMode: normalizeSortMode(stored.sortMode),
		reverseMode: stored.reverseMode === true,
		titleControlCharacterMode: normalizeTitleControlCharacterMode(
			stored.titleControlCharacterMode ?? stored.titleWhitespaceMode,
		),
		compactTextareaHeightLines: stored.compactTextareaHeightLines ?? 3.0,
	};
}

/* ==========================================================================
   内部状態更新用の関数群（DOM操作を行わず、内部データのみを更新する）
   ========================================================================== */

/**
 * メッセージの処理結果を現在の state に読み込む。
 *
 * @param {Object} actionData 復元するアクションデータ。
 */
function loadStateFromAction(actionData) {
	state.format = actionData.format ?? state.format;
	state.tabScope = actionData.tabScope ?? state.tabScope;
	if (Object.prototype.hasOwnProperty.call(actionData, "sortMode"))
		state.sortMode = normalizeSortMode(actionData.sortMode);
	state.reverseMode = actionData.reverseMode === true;
	state.titleControlCharacterMode = normalizeTitleControlCharacterMode(
		actionData.titleControlCharacterMode ?? actionData.titleWhitespaceMode ?? state.titleControlCharacterMode,
	);
	if (elements.titleControlCharacterSelect)
		elements.titleControlCharacterSelect.value = state.titleControlCharacterMode;
	syncFilterState(actionData);
	state.filteredTabs = actionData.filteredTabs ?? [];
	state.collectedTabs = Array.isArray(actionData.collectedTabs)
		? actionData.collectedTabs
		: (Array.isArray(actionData.filteredTabs) ? actionData.filteredTabs : []);
	state.blankCount = actionData.blankCount ?? 0;
	setDirtyState(false);
	updateSortModeUi();
	updateReverseModeUi();
	
	const tabScopeRadio = document.querySelector(`input[name="tabScope"][value="${state.tabScope}"]`);
	if (tabScopeRadio)
		tabScopeRadio.checked = true;
	
	const formatRadio = document.querySelector(`input[name="format"][value="${state.format}"]`);
	if (formatRadio)
		formatRadio.checked = true;
	
	updateUrlList(actionData);
	showStatus(actionData);
}

/* ==========================================================================
   UI 更新用の関数群（State のデータを DOM に反映する）
   ========================================================================== */

/**
 * ステータスメッセージを表示し、指定がない場合は要約を表示する。
 *
 * @param {{ ok?: boolean, message?: string, count?: number } | undefined} status 表示するステータス情報。
 */
function showStatus(status) {
	if (!elements.statusLabel)
		return;
	
	const count = status?.count ?? state.filteredTabs.length;
	
	if (status?.message) {
		elements.statusLabel.textContent = status.message;
		elements.statusLabel.className = `status ${status.ok ? "ok" : "error"}`;
		
		elements.statusLabel.classList.remove("flash");
		void elements.statusLabel.offsetWidth;
		elements.statusLabel.classList.add("flash");
	} else {
		clearStatusLabels();
		elements.statusLabel.textContent = buildCollectedSummaryText(count);
	}
}

/**
 * ステータス表示をクリアし、初期状態に戻す。
 */
function clearStatusLabels() {
	if (!elements.statusLabel)
		return;
	
	elements.statusLabel.textContent = "";
	elements.statusLabel.className = "status";
	elements.statusLabel.classList.remove("flash");
}

/**
 * 現在保持している収集結果を、現在のフィルタ設定で再評価して表示用データへ反映する。
 * タブの再収集は行わず、既に取得済みの一覧のみを再加工する。
 */
function reapplyFilterTabs(statusMessageBuilder = buildFilteredMessage) {
	const baseTabs = Array.isArray(state.collectedTabs) && state.collectedTabs.length > 0
		? state.collectedTabs
		: state.filteredTabs;
	const filteredTabs = normalizeAndFilterTabs(baseTabs, {
		filterBlankUrls: state.filterBlankUrls,
		filterDuplicateUrls: state.filterDuplicateUrls,
		filterSpecialUrls: state.filterSpecialUrls,
		decodeUrls: state.decodeUrls,
	});
	
	state.filteredTabs = filteredTabs;
	renderProcessedTabs(filteredTabs);
	
	showStatus({
		ok: true,
		message: statusMessageBuilder(filteredTabs.length),
		count: filteredTabs.length,
	});
}

/**
 * レコードにソート・順序反転を適用し、フォーマット済みテキストへ変換する。
 *
 * @param {TabEntry[]} tabs フィルタ適用済みタブ一覧。
 */
function renderProcessedTabs(tabs) {
	let processedTabs = sortTabs(tabs, state.sortMode, state.format);
	if (state.reverseMode)
		processedTabs = [...processedTabs].reverse();
	
	if (elements.urlList)
		elements.urlList.value = formatUrlList(processedTabs, state.format, state.titleControlCharacterMode);
	
	setDirtyState(false);
}

/**
 * URL一覧のテキストUIを更新する。
 *
 * @param {Object} [data] アクション状態データ。
 */
function updateUrlList(data) {
	if (!elements.urlList)
		return;
	
	elements.urlList.value = data?.text ?? "";
}

/**
 * 現在の表示モード状態に応じて UI の表示形式を切り替える。
 *
 * @param {string} displayMode 表示モード。
 */
function applyDisplayMode(displayMode) {
	const compact = displayMode === "compact";
	
	document.body.classList.toggle("compact", compact);
	setDirtyState(state.dirty);
	
	if (elements.urlList) {
		if (compact) {
			const heightLines = Math.min(20, Math.max(1, Number(state.compactTextareaHeightLines) || 3.0));
			const height = `calc(${heightLines * 1.4}em + 20px)`;
			elements.urlList.style.height = height;
			elements.urlList.style.maxHeight = height;
		} else {
			elements.urlList.style.removeProperty("height");
			elements.urlList.style.removeProperty("max-height");
		}
	}
	
	if (elements.modeButton) {
		elements.modeButton.textContent = compact ? "▼" : "▲";
		elements.modeButton.title = compact
			? "Switch to detailed view"
			: "Switch to compact view";
		elements.modeButton.setAttribute("aria-expanded", String(!compact));
	}
}

/* ==========================================================================
   UI イベントハンドラ
   ========================================================================== */

/**
 * 再生成ボタン押下時に対象URLを再収集する。
 */
async function onRefreshButtonClicked() {
	await executeUrlCollection();
}

/**
 * textareaの内容をクリップボードにコピーし、結果をステータスに表示する。
 */
async function onCopyButtonClicked() {
	if (!elements.urlList)
		return;
	
	const text = elements.urlList.value;
	const itemCount = text
		.split(/\r?\n|\n?\r/)               // 行ごとに分割
		.filter(line => line.trim() !== "") // 空白を除去して空でない行だけ残す
		.length;
	
	if (!text) {
		showStatus({
			ok: false,
			message: "No URLs to copy.",
		});
		return;
	}
	
	try {
		await navigator.clipboard.writeText(text);
		showStatus({
			ok: true,
			message: buildCopiedMessage(itemCount),
		});
	} catch (error) {
		showStatus({
			ok: false,
			message: "Copy failed.",
		});
	}
}

/**
 * タブ収集範囲の選択が変わったときに state と storage を更新し、一覧を再生成する。
 *
 * @param {Event} event changeイベント。
 * @returns {Promise<void>} 更新完了時に解決する Promise。
 */
async function onTabScopeSelectChanged(event) {
	if (event.target.name !== "tabScope")
		return;
	if (state.dirty)
		return;
	
	state.tabScope = event.target.value;
	
	// 最新の動作条件をストレージに記録する
	// このロジックはサービスワーカー側にも存在するが、
	// メッセージングに失敗した場合にも設定が確実に反映されるように
	// ここでも記録を実行する。（未検証）
	await chrome.storage.local.set({
		tabScope: state.tabScope,
	});
	
	await executeUrlCollection();
}

/**
 * フィルタリング設定の選択が変わったときに state と storage を更新し、一覧を再生成する。
 * 分岐処理を統合し、指定プロパティへの動的アクセスで合理化を図る。
 *
 * @param {Event} event changeイベント。
 * @returns {Promise<void>} 更新完了時に解決する Promise。
 */
async function onFilterSelectChanged(event) {
	const { name, checked } = event.target;
	
	if (!FILTER_CHECKBOX_NAMES.includes(name))
		return;
	if (state.dirty)
		return;
	
	state[name] = checked;
	
	await chrome.storage.local.set({
		[name]: state[name],
	});
	
	reapplyFilterTabs();
}

/**
 * URLデコード設定の選択が変わったときに state と storage を更新し、一覧を再生成する。
 *
 * @param {Event} event changeイベント。
 * @returns {Promise<void>} 更新完了時に解決する Promise。
 */
async function onDecodeSelectChanged(event) {
	if (event.target.name !== "decodeUrls")
		return;
	if (state.dirty)
		return;
	
	state.decodeUrls = event.target.checked;
	
	await chrome.storage.local.set({
		decodeUrls: state.decodeUrls,
	});
	
	reapplyFilterTabs(buildFormattedMessage);
}

async function onTitleControlCharacterModeChanged(event) {
	if (state.dirty)
		return;
	state.titleControlCharacterMode = normalizeTitleControlCharacterMode(event.target.value);
	await chrome.storage.local.set({
		titleControlCharacterMode: state.titleControlCharacterMode,
	});
	reapplyFilterTabs(buildFormattedMessage);
}

/**
 * ソート方式の選択が変わったときに state と storage を更新する。
 *
 * @param {Event} event changeイベント。
 * @returns {Promise<void>} 更新完了時に解決する Promise。
 */
async function onSortSelectChanged(event) {
	if (event.target.name !== "sortMode")
		return;
	if (state.dirty)
		return;
	
	state.sortMode = normalizeSortMode(event.target.value);
	updateSortModeUi();
	
	await chrome.storage.local.set({
		sortMode: state.sortMode,
	});
	reapplyFilterTabs(buildFormattedMessage);
	
	if (elements.sortModeMenu?.matches(":popover-open")) {
		elements.sortModeMenu.hidePopover();
		elements.sortMenuButton?.focus();
	}
}

/**
 * ポップオーバーの開閉状態をボタンへ反映する。
 *
 * @param {Event} event toggleイベント。
 */
function onSortModeMenuToggled(event) {
	const opened = event.newState === "open";
	elements.sortMenuButton?.setAttribute("aria-expanded", String(opened));
	
	if (opened)
		positionSortModeMenu();
}

/**
 * メニュー内のキーボード操作を処理する。
 *
 * @param {KeyboardEvent} event keydownイベント。
 */
function onSortModeMenuKeyDown(event) {
	if (!elements.sortModeMenu)
		return;
	
	if (event.key === "Tab") {
		event.preventDefault();
		elements.sortModeMenu.hidePopover();
		if (event.shiftKey) {
			elements.sortMenuButton?.focus();
		}
		else {
			elements.reverseButton?.focus();
		}
		return;
	}
	
	if (event.key === "Escape") {
		event.preventDefault();
		elements.sortModeMenu.hidePopover();
		elements.sortMenuButton?.focus();
		return;
	}

	if ((event.key === "Enter" || event.key === " ") && event.target instanceof HTMLInputElement) {
		event.preventDefault();
		event.target.checked = true;
		event.target.dispatchEvent(new Event("change", { bubbles: true }));
		return;
	}
	
	if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key))
		return;
	
	event.preventDefault();
	const radios = Array.from(elements.sortModeMenu.querySelectorAll('input[name="sortMode"]'));
	if (radios.length === 0)
		return;
	
	const currentIndex = radios.indexOf(document.activeElement);
	let nextIndex = 0;
	if (event.key === "ArrowDown")
		nextIndex = currentIndex < 0 ? 0 : (currentIndex + 1) % radios.length;
	else if (event.key === "ArrowUp")
		nextIndex = currentIndex < 0 ? radios.length - 1 : (currentIndex - 1 + radios.length) % radios.length;
	else if (event.key === "End")
		nextIndex = radios.length - 1;
	
	radios[nextIndex].focus();
}

/**
 * メニュー外へフォーカスが移動したときにポップオーバーを閉じる。
 *
 * @param {FocusEvent} event focusoutイベント。
 */
function onSortModeMenuFocusOut(event) {
	if (!elements.sortModeMenu?.matches(":popover-open"))
		return;
	if (event.relatedTarget instanceof Node && elements.sortModeMenu.contains(event.relatedTarget))
		return;
	
	elements.sortModeMenu.hidePopover();
}

/**
 * ソート基準メニューの位置をボタン直下に合わせる。
 */
function positionSortModeMenu() {
	if (!elements.sortModeMenu || !elements.sortMenuButton)
		return;
	
	const gap = 6;
	const buttonRect = elements.sortMenuButton.getBoundingClientRect();
	elements.sortModeMenu.style.left = `${buttonRect.right}px`;
	elements.sortModeMenu.style.top = `${buttonRect.bottom + gap}px`;
	
	const menuRect = elements.sortModeMenu.getBoundingClientRect();
	let left = buttonRect.right - menuRect.width;
	let top = buttonRect.bottom + gap;
	
	if (left < gap)
		left = gap;
	if (left + menuRect.width > window.innerWidth - gap)
		left = window.innerWidth - menuRect.width - gap;
	if (top + menuRect.height > window.innerHeight - gap)
		top = Math.max(gap, buttonRect.top - menuRect.height - gap);
	
	elements.sortModeMenu.style.left = `${left}px`;
	elements.sortModeMenu.style.top = `${top}px`;
}

/**
 * ソート基準メニューボタンと選択メニューの表示を現在の state に同期する。
 */
function updateSortModeUi() {
	const natural = state.sortMode === "natural";
	const none = state.sortMode === "none";
	const modeLabel = none ? "None" : natural ? "Natural" : "Alphabetic";
	
	if (elements.sortModeIcon)
		elements.sortModeIcon.src = none
			? "../../assets/ui-icons/sort_disabled_48.png"
			: natural
				? "../../assets/ui-icons/numeric_sort_48.png"
				: "../../assets/ui-icons/alphabetic_sort_48.png";
	
	for (const radio of document.querySelectorAll('input[name="sortMode"]')) {
		const checked = radio.value === state.sortMode;
		radio.checked = checked;
		radio.parentElement?.setAttribute("aria-checked", String(checked));
	}
	
	if (elements.sortMenuButton) {
		elements.sortMenuButton.title = "Choose sort mode";
		elements.sortMenuButton.setAttribute("aria-label", `Choose sort mode (${modeLabel})`);
	}
}

/**
 * メニューボタンからポップオーバーを開き、位置を再計算する。
 */
function onSortMenuButtonClicked() {
	requestAnimationFrame(() => {
		if (elements.sortModeMenu?.matches(":popover-open")) {
			positionSortModeMenu();
			getCheckedSortModeRadio()?.focus();
		}
	});
}

/**
 * ソートモードボタンのキーボード操作を処理する。
 *
 * @param {KeyboardEvent} event keydownイベント。
 */
function onSortMenuButtonKeyDown(event) {
	if (!["Enter", " ", "ArrowDown", "ArrowUp"].includes(event.key))
		return;
	
	event.preventDefault();
	if (!elements.sortModeMenu)
		return;
	
	if (elements.sortModeMenu.matches(":popover-open"))
		elements.sortModeMenu.hidePopover();
	else
		elements.sortModeMenu.showPopover();
	
	requestAnimationFrame(() => {
		if (!elements.sortModeMenu?.matches(":popover-open"))
			return;
		positionSortModeMenu();
		const checkedRadio = getCheckedSortModeRadio();
		if (event.key === "ArrowUp") {
			const radios = Array.from(elements.sortModeMenu.querySelectorAll('input[name="sortMode"]'));
			const checkedIndex = radios.indexOf(checkedRadio);
			radios[checkedIndex > 0 ? checkedIndex - 1 : radios.length - 1]?.focus();
		}
		else
			checkedRadio?.focus();
	});
}

/**
 * 現在選択中のソートモードラジオボタンを取得する。
 *
 * @returns {HTMLInputElement|null} 選択中のラジオボタン。
 */
function getCheckedSortModeRadio() {
	return document.querySelector('input[name="sortMode"]:checked');
}

/**
 * 出力フォーマットの選択が変わったときに state と UI を更新する。
 *
 * @param {Event} event changeイベント。
 * @returns {Promise<void>} 更新完了時に解決する Promise。
 */
async function onFormatSelectChanged(event) {
	if (event.target.name !== "format")
		return;
	if (state.dirty)
		return;
	
	state.format = event.target.value;
	
	// 動作条件履歴を記録する
	await chrome.storage.local.set({
		format: state.format,
	});
	
	// URLの再収集を行わず、既知のURLをもとにテキストを再フォーマットする
	const filteredTabs = state.filteredTabs;
	renderProcessedTabs(filteredTabs);
	
	showStatus({
		ok: true,
		message: buildFormattedMessage(filteredTabs.length),
		count: filteredTabs.length,
	});
}

/**
 * 表示モード切替ボタンが押されたときにモードを切り替える。
 *
 * @returns {Promise<void>} 保存と反映の完了時に解決する Promise。
 */
async function onModeButtonToggled() {
	const displayMode = state.displayMode === "detail"
		? "compact"
		: "detail";
	
	state.displayMode = displayMode;
	applyDisplayMode(displayMode);
	
	await chrome.storage.local.set({
		displayMode: state.displayMode,
	});
}

/**
 * 設定ボタン押下時に拡張機能のオプション画面を開く。
 *
 * @returns {Promise<void>} 設定画面を開き終えたときに解決する Promise。
 */
async function onSettingsButtonClicked() {
	await chrome.runtime.openOptionsPage();
}

/**
 * 順序反転モードを切り替える。
 */
async function onReverseButtonClicked() {
	if (state.dirty)
		return;
	
	state.reverseMode = !state.reverseMode;
	
	await chrome.storage.local.set({
		reverseMode: state.reverseMode,
	});
	updateReverseModeUi();
	reapplyFilterTabs(buildFormattedMessage);
}

/**
 * 順序反転ボタンの表示状態を現在の state に同期する。
 */
function updateReverseModeUi() {
	if (!elements.reverseButton)
		return;
	
	elements.reverseButton.setAttribute("aria-pressed", String(state.reverseMode));
	elements.reverseButton.classList.toggle("active", state.reverseMode);
	const title = state.reverseMode
		? "Restore normal order"
		: "Reverse the current URL order";
	elements.reverseButton.title = title;
	elements.reverseButton.setAttribute("aria-label", title);
	if (elements.reverseModeIcon) {
		elements.reverseModeIcon.src = state.reverseMode
			? "../../assets/ui-icons/mobiledata_arrows_48dp_000000_FILL0_wght400_GRAD200_opsz48.png"
			: "../../assets/ui-icons/mobiledata_off_48dp_000000_FILL0_wght400_GRAD200_opsz48.png";
	}
}

/**
 * textareaの表示テキストが編集されたことを記録する。
 */
function onUrlListChanged() {
	setDirtyState(true);
}

/**
 * ダーティ状態と設定UIのロック状態を同期する。
 *
 * @param {boolean} dirty 編集済みテキストかどうか。
 */
function setDirtyState(dirty) {
	state.dirty = dirty;
	
	if (elements.compactDirtyEditNotice)
		elements.compactDirtyEditNotice.hidden = !(dirty && state.displayMode === "compact");
	if (elements.detailDirtyEditNotice)
		elements.detailDirtyEditNotice.hidden = !(dirty && state.displayMode === "detail");
	
	if (elements.tabScopeSelect)
		elements.tabScopeSelect.disabled = dirty;
	if (elements.filterSelect)
		elements.filterSelect.disabled = dirty;
	if (elements.formatSelect)
		elements.formatSelect.disabled = dirty;
	if (elements.decodeSelect)
		elements.decodeSelect.disabled = dirty;
	if (elements.titleControlCharacterSelect)
		elements.titleControlCharacterSelect.disabled = dirty;
	if (elements.sortMenuButton)
		elements.sortMenuButton.disabled = dirty;
	if (elements.reverseButton)
		elements.reverseButton.disabled = dirty;
	if (elements.refreshButton)
		elements.refreshButton.disabled = dirty;
	
	for (const radio of document.querySelectorAll('input[name="sortMode"]'))
		radio.disabled = dirty;
	
	if (dirty && elements.sortModeMenu?.matches(":popover-open"))
		elements.sortModeMenu.hidePopover();
}

/**
 * ダーティな表示テキストを破棄し、現在の設定を再適用する。
 */
function onResetEditedTextButtonClicked() {
	reapplyFilterTabs(buildFormattedMessage);
}

/**
 * バックグラウンドから送信されたメッセージを受信し、状態の更新を UI に反映する。
 *
 * @param {Object} message 受信したメッセージ。
 * @param {string} [message.type] メッセージの種別。
 * @param {number} [message.tabId] アクション対象のタブID。
 * @param {Object} [message.actionState] 更新する状態データ。
 */
function onRuntimeMessage(message) {
	if (message?.type !== "action-state-updated")
		return;
	
	if (message.tabId !== state.tabId)
		return;
	
	loadStateFromAction(message.actionState);
}

/* イベント登録 */
document.addEventListener("DOMContentLoaded", onInitialLoaded);