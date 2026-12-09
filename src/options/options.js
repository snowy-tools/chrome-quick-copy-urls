/**
 * @fileoverview 設定画面（options.html）の制御スクリプト。
 * ユーザーが選択したグローバル設定を storage.local に保存し、バックグラウンドでのタブ収集範囲決定に利用させる。
 */

let tabScopeSelect = null;
let compactTextareaHeightInput = null;

/**
 * 画面ロード時に現在の設定値を読み込み、UIへ復元する。
 */
document.addEventListener("DOMContentLoaded", async () => {
	tabScopeSelect = document.getElementById("actionButtonTabScope");
	compactTextareaHeightInput = document.getElementById("compactTextareaHeightLines");
	const settings = await chrome.storage.local.get([
		"actionButtonTabScope",
		"actionButtonCollectRange",
		"compactTextareaHeightLines",
	]);
	
	if (tabScopeSelect)
		tabScopeSelect.value = settings.actionButtonTabScope
			?? settings.actionButtonCollectRange
			?? "highlighted";
	if (compactTextareaHeightInput)
		compactTextareaHeightInput.value = String(settings.compactTextareaHeightLines ?? 3.0);
	
	// DOM が利用可能になったタイミングでイベントリスナを登録する
	tabScopeSelect?.addEventListener("change", async (event) => {
		const target = event.target;
		
		await chrome.storage.local.set({
			actionButtonTabScope: target.value,
		});
		await chrome.storage.local.remove("actionButtonCollectRange");
	});

	compactTextareaHeightInput?.addEventListener("change", async (event) => {
		const target = event.target;
		const parsedValue = Number.parseFloat(target.value);
		const heightLines = Number.isFinite(parsedValue)
			? Math.min(20, Math.max(1, parsedValue))
			: 3.0;

		target.value = String(heightLines);
		await chrome.storage.local.set({
			compactTextareaHeightLines: heightLines,
		});
	});

});