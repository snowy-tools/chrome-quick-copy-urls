/**
 * @fileoverview ポップアップ画面のUI状態を管理する。
 * 保存済み動作条件、自身が属するタブの直近のアクション結果、表示モードを統合し、
 * 収集したURLの一覧やコピー状態を表示する。
 */

import { countFormattedRecords, countTextLines, formatUrlList, isEmptyCopyTarget, normalizeLineBreak, replaceLineBreaks } from "../shared/formatter.js";
import { normalizeAndFilterTabs } from "../shared/filter.js";
import { sortTabs } from "../shared/sorter.js";
import {
	buildFilteredMessage,
	buildFormattedMessage,
	buildCopiedMessage,
	buildCopiedLinesMessage,
	buildEditedLinesMessage,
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
	displayMode: "detail",
	tabId: null,
	blankCount: 0,
	filterBlankUrls: false,
	filterDuplicateUrls: false,
	duplicateHexCase: false,
	filterSpecialUrls: false,
	decodeUrls: false,
	sortMode: "none",
	reverseMode: false,
	lineBreak: "LF",
	copyEmptyOutput: true,
	usePendingUrl: false,
	formulaMitigation: false,
	dirty: false,
	generatedText: "",
	compactTextareaHeightLines: 3.0,
};

const FILTER_CHECKBOX_NAMES = [
	"filterBlankUrls",
	"filterDuplicateUrls",
	"filterSpecialUrls",
	"duplicateHexCase",
];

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
	state.duplicateHexCase = filterOptions.duplicateHexCase === true;
	state.formulaMitigation = filterOptions.formulaMitigation === true;
	
	for (const name of FILTER_CHECKBOX_NAMES) {
		const checkbox = document.querySelector(`input[name="${name}"]`);
		if (checkbox)
			checkbox.checked = state[name];
	}
	
	const decodeCheckbox = document.querySelector('input[name="decodeUrls"]');
	if (decodeCheckbox)
		decodeCheckbox.checked = state.decodeUrls;

	const duplicateHexCaseCheckbox = document.querySelector('input[name="duplicateHexCase"]');
	if (duplicateHexCaseCheckbox)
		duplicateHexCaseCheckbox.checked = state.duplicateHexCase;

	updateFormulaMitigationAvailability();
}

/**
 * DOM要素の参照を保持するオブジェクト。
 */
const elements = {
	tabScopeSelect: /** @type {HTMLFieldSetElement|null} */ null,
	formatSelect: /** @type {HTMLFieldSetElement|null} */ null,
	filterSelect: /** @type {HTMLFieldSetElement|null} */ null,
	decodeSelect: /** @type {HTMLFieldSetElement|null} */ null,
	lineBreakSelect: /** @type {HTMLSelectElement|null} */ null,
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
	compactDirtyEditNotice: /** @type {HTMLElement|null} */ null,
	detailDirtyEditNotice: /** @type {HTMLElement|null} */ null,
	resetEditedTextButtons: /** @type {NodeListOf<HTMLButtonElement>|null} */ null,
};

let nonWebUrlHintPinned = false;
let decodeUrlHintPinned = false;
let pendingSortMode = null;

function bindDomElements() {
	// Fetch DOM elements after DOMContentLoaded
	elements.tabScopeSelect = /** @type {HTMLFieldSetElement|null} */ document.getElementById("tabScopeSelect");
	elements.formatSelect = /** @type {HTMLFieldSetElement|null} */ document.getElementById("formatSelect");
	elements.filterSelect = /** @type {HTMLFieldSetElement|null} */ document.getElementById("filterSelect");
	elements.decodeSelect = /** @type {HTMLFieldSetElement|null} */ document.getElementById("decodeSelect");
	elements.lineBreakSelect = /** @type {HTMLSelectElement|null} */ document.getElementById("lineBreakSelect");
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
	const formulaMitigationCheckbox = document.querySelector('input[name="formulaMitigation"]');
	if (formulaMitigationCheckbox)
		formulaMitigationCheckbox.addEventListener("change", onFormulaMitigationChanged);
	if (elements.lineBreakSelect)
		elements.lineBreakSelect.addEventListener("change", onLineBreakSelectChanged);
	if (elements.sortModeMenu) {
		elements.sortModeMenu.addEventListener("toggle", onSortModeMenuToggled);
		elements.sortModeMenu.addEventListener("focusout", onSortModeMenuFocusOut);
		elements.sortModeMenu.addEventListener("keydown", onSortModeMenuKeyDown);
		for (const option of elements.sortModeMenu.querySelectorAll("[data-sort-mode]")) {
			option.addEventListener("click", onSortModeOptionClicked);
		}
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
	state.lineBreak = normalizeLineBreak(data.lineBreak);
	state.copyEmptyOutput = data.copyEmptyOutput !== false;
	state.usePendingUrl = data.usePendingUrl === true;
	state.formulaMitigation = data.formulaMitigation === true;
	syncFilterState(data);
	
	// Bind DOM elements and register UI event listeners now that DOM is ready
	bindDomElements();
	if (elements.lineBreakSelect)
		elements.lineBreakSelect.value = state.lineBreak;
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
			duplicateHexCase: state.duplicateHexCase,
			filterSpecialUrls: state.filterSpecialUrls,
			decodeUrls: state.decodeUrls,
			sortMode: state.sortMode,
			reverseMode: state.reverseMode,
			lineBreak: state.lineBreak,
			usePendingUrl: state.usePendingUrl,
			formulaMitigation: state.formulaMitigation,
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
		state.generatedText = response?.text ?? "";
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
		displayMode: stored.displayMode ?? "detail",
		format: stored.format ?? "url",
		tabScope: stored.tabScope ?? stored.collectRange ?? "highlighted",
		filterBlankUrls: stored.filterBlankUrls ?? false,
		filterDuplicateUrls: stored.filterDuplicateUrls ?? false,
		duplicateHexCase: stored.duplicateHexCase === true,
		filterSpecialUrls: stored.filterSpecialUrls ?? false,
		decodeUrls: stored.decodeUrls ?? false,
		sortMode: normalizeSortMode(stored.sortMode),
		reverseMode: stored.reverseMode === true,
		lineBreak: normalizeLineBreak(stored.lineBreak),
		copyEmptyOutput: stored.copyEmptyOutput !== false,
		usePendingUrl: stored.usePendingUrl === true,
		formulaMitigation: stored.formulaMitigation === true,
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
	state.duplicateHexCase = actionData.duplicateHexCase === true;
	if (Object.prototype.hasOwnProperty.call(actionData, "sortMode"))
		state.sortMode = normalizeSortMode(actionData.sortMode);
	state.reverseMode = actionData.reverseMode === true;
	state.lineBreak = normalizeLineBreak(actionData.lineBreak);
	state.copyEmptyOutput = actionData.copyEmptyOutput !== false;
	state.usePendingUrl = actionData.usePendingUrl === true;
	state.formulaMitigation = actionData.formulaMitigation === true;
	syncFilterState(actionData);
	state.filteredTabs = actionData.filteredTabs ?? [];
	state.collectedTabs = Array.isArray(actionData.collectedTabs)
		? actionData.collectedTabs
		: (Array.isArray(actionData.filteredTabs) ? actionData.filteredTabs : []);
	state.blankCount = actionData.blankCount ?? 0;
	state.generatedText = actionData.text ?? "";
	setDirtyState(false);
	updateSortModeUi();
	updateReverseModeUi();
	
	const tabScopeRadio = document.querySelector(`input[name="tabScope"][value="${state.tabScope}"]`);
	if (tabScopeRadio)
		tabScopeRadio.checked = true;
	
	const formatRadio = document.querySelector(`input[name="format"][value="${state.format}"]`);
	if (formatRadio)
		formatRadio.checked = true;

	if (elements.lineBreakSelect)
		elements.lineBreakSelect.value = state.lineBreak;
	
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
 * ステータスメッセージを黄色のフラッシュなしで表示する。
 *
 * @param {{ ok?: boolean, message?: string } | undefined} status 表示するステータス情報。
 */
function showStatusQuiet(status) {
	if (!elements.statusLabel)
		return;

	elements.statusLabel.textContent = status?.message ?? "";
	elements.statusLabel.className = `status ${status?.ok ? "ok" : "error"}`;
	elements.statusLabel.classList.remove("flash");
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
		duplicateHexCase: state.duplicateHexCase,
		filterSpecialUrls: state.filterSpecialUrls,
		decodeUrls: state.decodeUrls,
		preserveUrls: state.format === "url",
		usePendingUrl: state.usePendingUrl,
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
		elements.urlList.value = formatUrlList(processedTabs, state.format);
	
	state.generatedText = elements.urlList?.value ?? "";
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
	state.generatedText = data?.text ?? "";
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
	const itemCount = state.dirty
		? countTextLines(text)
		: countFormattedRecords(text, state.format);
	const settings = await chrome.storage.local.get("copyEmptyOutput");
	const copyEmptyOutput = settings.copyEmptyOutput !== false;
	
	if (isEmptyCopyTarget(text) && !copyEmptyOutput) {
		showStatus({
			ok: false,
			message: "Empty output was not copied.",
		});
		return;
	}
	
	try {
		const copyResult = await chrome.runtime.sendMessage({
			type: "copy-text",
			text,
			lineBreak: state.lineBreak,
		});
		if (!copyResult?.ok)
			throw new Error(copyResult?.error || "Copy failed.");

		showStatus({
			ok: true,
			message: state.dirty
				? buildCopiedLinesMessage(itemCount)
				: buildCopiedMessage(itemCount),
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

/**
 * 数式対策設定の選択を state と storage に保存する。
 *
 * @param {Event} event changeイベント。
 * @returns {Promise<void>} 更新完了時に解決する Promise。
 */
async function onFormulaMitigationChanged(event) {
	if (event.target.name !== "formulaMitigation")
		return;
	if (state.dirty)
		return;

	state.formulaMitigation = event.target.checked;
	await chrome.storage.local.set({
		formulaMitigation: state.formulaMitigation,
	});
}

/**
 * 数式対策はTSV/CSV出力でのみ選択可能にする。
 */
function updateFormulaMitigationAvailability() {
	const checkbox = document.querySelector('input[name="formulaMitigation"]');
	if (!checkbox)
		return;

	checkbox.checked = state.formulaMitigation;
	checkbox.disabled = state.dirty || (state.format !== "tsv" && state.format !== "csv");
}

/**
 * 改行コード設定の選択を state と storage に保存する。
 *
 * @param {Event} event changeイベント。
 * @returns {Promise<void>} 更新完了時に解決する Promise。
 */
async function onLineBreakSelectChanged(event) {
	if (event.target !== elements.lineBreakSelect)
		return;

	state.lineBreak = normalizeLineBreak(event.target.value);
	await chrome.storage.local.set({
		lineBreak: state.lineBreak,
	});
}

/**
 * ポップオーバーの開閉状態をボタンへ反映する。
 *
 * @param {Event} event toggleイベント。
 */
function onSortModeMenuToggled(event) {
	const opened = event.newState === "open";
	elements.sortMenuButton?.setAttribute("aria-expanded", String(opened));
	
	if (opened) {
		pendingSortMode = null;
		positionSortModeMenu();
		requestAnimationFrame(() => {
			getSelectedSortModeOption()?.focus();
		});
	}
	else {
		pendingSortMode = null;
	}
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
		commitPendingSortMode();
		moveFocusFromSortMenuButton(event.shiftKey);
		return;
	}
	
	if (event.key === "Escape") {
		event.preventDefault();
		pendingSortMode = null;
		elements.sortModeMenu.hidePopover();
		elements.sortMenuButton?.focus();
		return;
	}

	if ((event.key === "Enter" || event.key === " ") && event.target instanceof HTMLElement) {
		event.preventDefault();
		pendingSortMode = normalizeSortMode(event.target.dataset.sortMode);
		commitPendingSortMode();
		elements.sortModeMenu.hidePopover();
		elements.sortMenuButton?.focus();
		return;
	}
	
	if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key))
		return;
	
	event.preventDefault();
	const options = getSortModeOptions();
	if (options.length === 0)
		return;
	
	const currentIndex = options.indexOf(document.activeElement);
	let nextIndex = 0;
	if (event.key === "ArrowDown")
		nextIndex = currentIndex < 0 ? 0 : (currentIndex + 1) % options.length;
	else if (event.key === "ArrowUp")
		nextIndex = currentIndex < 0 ? options.length - 1 : (currentIndex - 1 + options.length) % options.length;
	else if (event.key === "End")
		nextIndex = options.length - 1;
	
	pendingSortMode = normalizeSortMode(options[nextIndex].dataset.sortMode);
	options[nextIndex].focus();
}

/**
 * メニュー内の項目がクリックされたときに確定する。
 *
 * @param {MouseEvent} event clickイベント。
 */
function onSortModeOptionClicked(event) {
	if (!(event.currentTarget instanceof HTMLElement))
		return;
	
	pendingSortMode = normalizeSortMode(event.currentTarget.dataset.sortMode);
	commitPendingSortMode();
	elements.sortModeMenu?.hidePopover();
	elements.sortMenuButton?.focus();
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
	commitPendingSortMode();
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
	
	for (const option of getSortModeOptions()) {
		option.setAttribute("aria-selected", String(option.dataset.sortMode === state.sortMode));
	}
	
	if (elements.sortMenuButton) {
		elements.sortMenuButton.title = "Choose URL sort mode";
		elements.sortMenuButton.setAttribute("aria-label", `Choose URL sort mode (${modeLabel})`);
	}
}

/**
 * メニューボタンからポップオーバーを開き、位置を再計算する。
 */
function onSortMenuButtonClicked() {
	requestAnimationFrame(() => {
		if (elements.sortModeMenu?.matches(":popover-open")) {
			positionSortModeMenu();
			getSelectedSortModeOption()?.focus();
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
		const selectedOption = getSelectedSortModeOption();
		if (event.key === "ArrowUp") {
			const options = getSortModeOptions();
			const selectedIndex = options.indexOf(selectedOption);
			const nextIndex = selectedIndex > 0 ? selectedIndex - 1 : options.length - 1;
			pendingSortMode = normalizeSortMode(options[nextIndex]?.dataset.sortMode);
			options[nextIndex]?.focus();
		}
		else
			selectedOption?.focus();
	});
}

/**
 * ソートモードの選択肢を取得する。
 *
 * @returns {HTMLElement[]} 選択肢。
 */
function getSortModeOptions() {
	if (!elements.sortModeMenu)
		return [];
	return Array.from(elements.sortModeMenu.querySelectorAll("[data-sort-mode]"));
}

/**
 * 現在確定中のソートモード選択肢を取得する。
 *
 * @returns {HTMLElement|null} 選択中の選択肢。
 */
function getSelectedSortModeOption() {
	return getSortModeOptions().find((option) => option.dataset.sortMode === state.sortMode) ?? null;
}

/**
 * メニューで保留中のソートモードを確定し、設定と出力を更新する。
 *
 * @returns {Promise<void>} 更新完了時に解決する Promise。
 */
async function commitPendingSortMode() {
	if (!pendingSortMode || state.dirty)
		return;
	
	const nextMode = normalizeSortMode(pendingSortMode);
	pendingSortMode = null;
	if (nextMode === state.sortMode)
		return;
	
	state.sortMode = nextMode;
	updateSortModeUi();
	await chrome.storage.local.set({
		sortMode: state.sortMode,
	});
	reapplyFilterTabs(buildFormattedMessage);
}

/**
 * ソートメニューを基準に通常のDOM順序へフォーカスを移動する。
 *
 * @param {boolean} backwards Shift+Tabの場合はtrue。
 */
function moveFocusFromSortMenuButton(backwards) {
	if (!elements.sortMenuButton)
		return;
	
	const candidates = Array.from(document.querySelectorAll(
		"button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), a[href], [tabindex]:not([tabindex='-1'])",
	)).filter((element) => {
		if (!(element instanceof HTMLElement))
			return false;
		if (element.closest("#sortModeMenu"))
			return false;
		return element.getClientRects().length > 0;
	});
	
	const triggerIndex = candidates.indexOf(elements.sortMenuButton);
	if (triggerIndex < 0)
		return;
	
	const nextIndex = backwards ? triggerIndex - 1 : triggerIndex + 1;
	candidates[nextIndex]?.focus();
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
	updateFormulaMitigationAvailability();
	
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
	if (!elements.urlList)
		return;

	const dirty = normalizeManualEditText(elements.urlList.value) !== normalizeManualEditText(state.generatedText);
	setDirtyState(dirty);

	if (dirty) {
		showStatusQuiet({
			ok: true,
			message: buildEditedLinesMessage(countTextLines(elements.urlList.value)),
		});
	} else {
		showStatusQuiet({
			ok: true,
			message: buildFormattedMessage(state.filteredTabs.length),
		});
	}
}

/**
 * 手動編集と生成テキストの差分比較に使用する改行をLFへ正規化する。
 *
 * @param {string} text 比較対象のテキスト。
 * @returns {string} LF正規化済みテキスト。
 */
function normalizeManualEditText(text) {
	return String(text ?? "").replace(/\r\n|\r|\n/g, "\n");
}

/**
 * ダーティ状態と設定UIのロック状態を同期する。
 *
 * @param {boolean} dirty 編集済みテキストかどうか。
 */
function setDirtyState(dirty) {
	state.dirty = dirty;
	updateFormulaMitigationAvailability();
	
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
	const decodeCheckbox = document.querySelector('input[name="decodeUrls"]');
	if (decodeCheckbox)
		decodeCheckbox.disabled = dirty;
	if (elements.sortMenuButton)
		elements.sortMenuButton.disabled = dirty;
	if (elements.reverseButton)
		elements.reverseButton.disabled = dirty;
	if (elements.refreshButton)
		elements.refreshButton.disabled = dirty;
	
	for (const option of getSortModeOptions())
		option.disabled = dirty;
	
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