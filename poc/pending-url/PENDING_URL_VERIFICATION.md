# pendingUrl verification

This verification checks the `usePendingUrl` setting in Chrome while a tab is still loading. The worksheet records the browser and OS, captures clipboard contents, compares them with expected values, validates the synthetic unavailable-properties result, and exports one JSON record.

## Start

1. Run `node poc/pending-url/verify-pending-url.mjs`.
2. The launcher opens only the worksheet. Keep the terminal window open until the test is complete; press Enter in it to stop the local server.

## Worksheet procedure

1. In Options, set `Use pendingUrl fallback` Off, `Tab collection scope for toolbar button` to Selected tabs, and `Copy empty output` On.
2. Before opening a fixture, open the extension popup on an ordinary tab, set Format to Plain URL list, and close the popup. This saves the format for Quick copy.
3. In worksheet Step 3, click **Put fallback-Off marker on clipboard**, then **Open loading fixture for fallback Off**. Click the extension toolbar button while the fixture is loading. Return to the worksheet and click **Capture clipboard result**. The worksheet automatically passes only when the clipboard contains one empty URL record, represented by a line break. Do not inspect the popup text area; if clipboard reading is blocked, paste the clipboard contents into the field for automatic
   evaluation.
4. In Options, change only `Use pendingUrl fallback` to On.
5. In worksheet Step 4, click **Put fallback-On marker on clipboard**, then **Open loading fixture for fallback On**. Click the extension toolbar button while the fixture is loading. Return to the worksheet and click **Capture clipboard result**. The displayed expected URL is generated for that fixture. Compare the URL record content; the Plain URL list adds a trailing line break. The fixture response is delayed for 30 seconds.
6. In Step 5, use **Copy both-unavailable check** to copy the diagnostic code. Run it in the extension Service Worker Console, paste its full JSON output into the field, and click **Check diagnostic result**. Pass requires `syntheticResult` to be an empty string. The normal Chrome tab fields are recorded only as diagnostic values.
7. Enter any unexpected behavior in Notes, click **Generate JSON**, then copy or download the record.

If clipboard access is blocked, copy the clipboard contents manually into the corresponding result field. The worksheet performs the same comparison on the entered value. Keep the terminal running until the JSON record is saved.
