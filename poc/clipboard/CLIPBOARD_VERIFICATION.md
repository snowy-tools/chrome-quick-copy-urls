# Clipboard verification

This document describes the standalone Windows script used to verify the
Quick copy and popup clipboard paths.

The script is for development and release verification. It is not included in
the extension package and does not change the extension.
Run the commands in this document from the repository root unless stated otherwise.

## Prerequisites

- Windows
- Chrome
- Node.js
- The unpacked extension loaded from the repository root (required for
  `--check`; not required for `--api-probe`)

## Verify Chrome's Clipboard API independently

```powershell
node poc/clipboard/verify-copy-paths.mjs --api-probe
```

When verifying the extension, `navigator.clipboard.writeText()` can fail in Chrome's offscreen document, causing the extension to fall back to `execCommand("copy")`.
This diagnostic mode bypasses the extension and tests Chrome's Clipboard API directly.

The extension does not need to be loaded for this mode.
The script opens a fixture page with buttons for LF, CRLF, and CR input.
Click the button named in the terminal and wait for the page to report success.
Then press Alt+Tab to return to the terminal and press Enter.
Clicking the page button provides the focus and user gesture required by Chrome.
Do not call `navigator.clipboard.writeText()` from DevTools for this test.
The script compares the raw `CF_UNICODETEXT` value after the write with the expected Windows clipboard value (CRLF).

In tests run on 2026-12-22, LF and CR inputs were written as CRLF in `CF_UNICODETEXT`, while CRLF input remained CRLF.
This conversion also occurs when the Clipboard API is called directly, independently of the extension's fallback behavior.
In Chromium's Blink implementation, `SystemClipboard::WritePlainText` on Windows calls `NormalizeLineEndingsToCrLf` before writing, converting standalone LF and CR to CRLF ([implementation](https://github.com/chromium/chromium/blob/main/third_party/blink/renderer/core/clipboard/system_clipboard.cc), [conversion function](https://github.com/chromium/chromium/blob/main/third_party/blink/renderer/platform/wtf/text/line_ending.cc)).
Therefore, these results match the behavior of Chrome's Windows Clipboard API path; they do not show that Windows itself transforms arbitrary clipboard writes.

## Fixture setup

Run the verification with the fixed HTML fixtures:

```powershell
node poc/clipboard/verify-copy-paths.mjs --check --method both --report copy-verification.json
```

The script starts a temporary server on `127.0.0.1:41739` and opens two tabs:

- `http://127.0.0.1:41739/clipboard-tab.html?fixture=alpha`
- `http://127.0.0.1:41739/clipboard-tab.html?fixture=line-break`

The fixture page sets the titles to `Alpha, "Beta"` and `Line break`.
The matrix uses the corresponding local HTTP URL for each tab.

The script stops the temporary server when the check ends.

The port must be available. If another process is already using
`127.0.0.1:41739`, stop that process or close the conflicting listener before
running the check.

The script does not change the extension's settings. Set the following settings
before running the check:

- In the popup, set **Scope** to **Current window**.
- On the Options page, set **Tab collection scope for toolbar button** to
  **Current window**.
- In the popup **Filters** section, leave **Exclude blank URLs**,
  **Exclude special URLs**, **Remove duplicate URLs**, and
  **Ignore hex digit case** disabled.
- Set **URL sort mode** to **None**.
- Leave **Decode URLs** disabled.
- Set the **Format** requested for each case.

## Terms used by the script

- **Quick copy** means automatic copying triggered by the extension toolbar
  button or a keyboard shortcut. It uses the saved popup processing settings
  and the toolbar collection scope from the Options page.
- **Popup copy** means copying with the popup's **Copy** button. It uses the
  settings currently selected in the popup.
- **Format** means the output format shown in the popup, such as CSV or JSON.
- **JSON result report** means the optional machine-readable file named by
  `--report`. It contains case settings, expected text, actual clipboard text,
  and PASS/FAIL status.

## List expected output

From the repository root, list the expected output for all nine formats:

```powershell
node poc/clipboard/verify-copy-paths.mjs --list
```

Each format is printed with its expected Windows clipboard text:

```text
Format: CSV (csv)
Expected Windows clipboard text: "<JSON-escaped text>"
```

Line endings are shown as JSON escape sequences. Chromium on Windows writes
the plain-text clipboard representation using CRLF.

The matrix can be narrowed:

```powershell
node poc/clipboard/verify-copy-paths.mjs --list --format csv
node poc/clipboard/verify-copy-paths.mjs --list --format json
```

Supported formats are `url`, `csv`, `tsv`, `json`, `markdown-link`,
`markdown-list`, `markdown-table`, `html-link`, and `html-list`.

## Terminal colors

When standard output is an interactive terminal:

- Headings are bold and cyan.
- Format, scope, route, setup block, and report values are bold
  and yellow.
- Labels are cyan.
- Expected clipboard text uses the terminal's normal text color without
  emphasis.
- Actual clipboard text is bright red on FAIL.
- PASS results are bold and green.
- FAIL results are bold and red.

ANSI colors are disabled automatically when output is redirected or when the
`NO_COLOR` environment variable is set. They can also be disabled explicitly:

```powershell
node poc/clipboard/verify-copy-paths.mjs --list --no-color
```

## Run interactive verification

Run all Quick copy and Popup copy cases:

```powershell
node poc/clipboard/verify-copy-paths.mjs --check --method both --report copy-verification.json
```

The script uses each format as a setup block and the copy routes as the small
unit:

1. One setup block contains one **Format**.
2. Set the popup **Format** radio button.
3. Check the requested copy routes:
   Quick copy, Popup copy, or both.
4. For a Quick copy route, trigger the extension toolbar button or a keyboard
   shortcut. Quick copy uses the settings saved in the popup and the toolbar
   collection scope from the Options page.
5. For a Popup copy route, open or keep open the popup and click **Copy**.
   Popup copy uses the settings currently selected in the popup.
6. Return to the terminal and press Enter after each copy route.

When `--method both` is used, Quick copy and Popup copy are checked
consecutively within each format block.

The extension normalizes copy input to LF. The script reads the raw Windows
`CF_UNICODETEXT` data through Win32 `GetClipboardData` and compares it exactly
with the expected text after Chromium's Windows conversion to CRLF. It does
not use a clipboard helper that could normalize line endings while reading.

## Interpret the result

`PASS` means that the clipboard text matches the expected Windows clipboard
text, including CRLF line endings.

`FAIL` means that at least one character or line-break sequence differs. The
terminal prints both the expected and actual JSON-escaped values.

On Windows, Chromium's Blink `SystemClipboard::WritePlainText` normalizes
plain-text line endings to CRLF before writing them to the native clipboard.
The direct API probe checks this conversion independently of the extension;
its LF, CRLF, and CR inputs should all produce CRLF in `CF_UNICODETEXT`.
`pyperclip.paste()` reads that format without normalizing the returned text.

The final summary reports the number of passed cases. The process exits with
a nonzero status when one or more cases fail.

Use `--report` to save machine-readable results:

```powershell
node poc/clipboard/verify-copy-paths.mjs --check --method both --report copy-verification.json
```

The report contains source-route self-checks and the complete case results,
including expected text, actual text, and pass/fail status.

## Narrowed runs

Check one copy route:

```powershell
node poc/clipboard/verify-copy-paths.mjs --check --method quick
node poc/clipboard/verify-copy-paths.mjs --check --method popup
```

Check one format:

```powershell
node poc/clipboard/verify-copy-paths.mjs --check --method both --format csv
```
