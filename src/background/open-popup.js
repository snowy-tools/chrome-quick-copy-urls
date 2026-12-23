/**
 * コマンド実行後に必要な場合のみ、ポップアップ画面を開く。
 *
 * @param {typeof chrome.action} action Chrome拡張機能のAction API。
 * @param {(error: unknown) => void} onUnexpectedFailure 想定外の表示失敗時の通知。
 * @returns {Promise<"displayed"|"already-open"|"failed">} ポップアップの表示結果。
 */
export async function openPopup(action, onUnexpectedFailure = () => {
}) {
	if (!action.openPopup)
		return "failed";
	
	try {
		await action.setPopup({
			popup: "src/popup/popup.html",
		});
		await action.openPopup();
		return "displayed";
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		
		if (/Could not find an active browser window/i.test(message))
			return "already-open";
		
		onUnexpectedFailure(error);
		return "failed";
	} finally {
		await action.setPopup({
			popup: "",
		});
	}
}
