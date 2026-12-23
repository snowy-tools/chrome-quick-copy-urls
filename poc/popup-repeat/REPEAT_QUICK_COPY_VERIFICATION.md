# Quick copy popup verification

This verification checks that Quick copy replaces an open popup and clears manual-edit state.

## Start

1. Run `node scripts/package-extension.mjs`.
2. Load or reload the extension in Chrome.
3. Run `node poc/popup-repeat/verify-repeat-quick-copy.mjs`.
4. The launcher opens only the verification worksheet.

The worksheet contains eight ordered steps. Complete each step in place; do not switch to a separate instruction page.

## Step actions

1. **Environment:** Chrome and the operating system are detected automatically. Use **Detect browser and OS again** only if the values are unknown.
2. **Prepare fixture tabs:** Use **Open fixture tabs**. Drag `quick-copy-a` and `quick-copy-b` together into a separate fixture window. Keep the worksheet in a different window and ensure the fixture window contains only the two fixture tabs.
3. **Create a manual edit:** In the popup for `quick-copy-a`, set the following controls.
  - **Scope:** Selected tabs
  - **Format:** TSV
  - **Sort mode:** None

   Replace the popup text area with the data value **T043-MANUAL-EDIT**. In the popup, press the popup **Copy** button to copy the manual text to the clipboard. Do not press Ctrl+C or select text with the keyboard. Then use **Capture before** to read the clipboard.
4. **First run:** With the popup still open, press the configured **Quick copy shortcut for selected tabs** once. The default shortcut is **Alt+Shift+1**. If it was changed in `chrome://extensions/shortcuts`, use the assigned shortcut instead. Use **Capture after**, then record these visible comparisons.
  - **Popup status text is replaced:** Compare the status after the manual Copy with the status after Quick copy. The first status reports copied lines; the Quick copy status reports copied records.
  - **Popup text area is replaced:** Before Quick copy, the text area is `T043-MANUAL-EDIT`. After Quick copy, it is generated TSV and no longer contains `T043-MANUAL-EDIT`.
  - **Manual-edit state is cleared:** Reset edits is no longer shown and the text area matches the generated text.

   This run does not change the fixed popup settings, so no setting replacement judgment is needed.
5. **Different scope:** Keep the `quick-copy-a` popup open. Do not switch tabs in the fixture window.
  - Keep **Format:** TSV
  - Keep **Sort mode:** None

   Replace the popup text area with the data value **T043-SECOND-MANUAL-EDIT**. In the popup, press the popup **Copy** button to copy the manual text to the clipboard. Do not press Ctrl+C or select text with the keyboard. Use **Capture before** to read the clipboard.

   With the popup still open, press the configured **Quick copy shortcut for current window** once. The default is **Alt+Shift+2**; use the assigned shortcut from `chrome://extensions/shortcuts` if it was changed. Then use **Capture after** to read the clipboard.

   Pass the Current window replacement check if the text area changes from exactly `T043-SECOND-MANUAL-EDIT` to generated TSV from the Current window scope. Pass the manual-edit check only if Reset edits disappears and the text area matches the generated text. Pass the scope check only if the popup displays Current window.
6. **Multiple popup windows:** If two popup windows can be opened, set the following values.
  - **Both popups - Format:** TSV
  - **Both popups - Formula mitigation:** Off
  - **quick-copy-a popup only - Formula mitigation:** On

   The quick-copy-b popup must remain **Formula mitigation=Off**. Use **Not applicable** only when a second popup cannot be opened.
7. **Notes:** Record unexpected behavior or Chrome details.
8. **Export:** Generate JSON, copy the result, or download `quick-copy-popup-verification.json`.

The export includes environment values, the fixed instructions, both sets of clipboard text, clipboard-change flags, individual judgments, observations, and notes.
