# Clipboard verification

This document describes the standalone Windows script used to verify the
Quick copy and popup clipboard paths.

The script is for development and release verification. It is not included in
the extension package and does not change the extension.

## Prerequisites

- Windows
- Chrome
- Node.js
- The unpacked extension loaded from the repository root

## Chrome の Clipboard API を単独で検証する

```powershell
node scripts/verify-copy-paths.mjs --api-probe
```

拡張機能経由の検証では、Chrome のオフスクリーン文書で
`navigator.clipboard.writeText()` が失敗すると、`execCommand("copy")` に
フォールバックする場合があります。この診断モードは拡張機能を介さず、
Chrome の Clipboard API を直接検証します。

このモードでは拡張機能をロードする必要はありません。スクリプトが開く
fixtureページにはLF、CRLF、CR用のボタンがあります。ターミナルに表示された
改行設定と同じボタンをページ上でクリックし、成功メッセージを確認してください。
その後、Alt+Tabでターミナルに戻ってEnterを押します。ボタン操作により、
Chromeが要求するページのフォーカスとユーザー操作を満たします。
この検証ではDevToolsから`navigator.clipboard.writeText()`を実行しないでください。
スクリプトは書き込み後の生の`CF_UNICODETEXT`値を期待値と比較します。

2026-12-22の実測では、LF入力とCR入力は`CF_UNICODETEXT`上でCRLFとなり、
CRLF入力だけが一致しました。これは拡張機能のフォールバックではなく、
直接呼び出したClipboard APIでも起きる変換です。ChromiumのBlink実装では、
Windowsビルドの`SystemClipboard::WritePlainText`が書き込み前に
`NormalizeLineEndingsToCrLf`を呼び出し、単独のLFとCRをCRLFへ正規化します
([実装](https://github.com/chromium/chromium/blob/main/third_party/blink/renderer/core/clipboard/system_clipboard.cc),
[変換関数](https://github.com/chromium/chromium/blob/main/third_party/blink/renderer/platform/wtf/text/line_ending.cc))。
したがって、今回の結果はChromeのWindows向けClipboard API経路の挙動と一致し、
Windows自体が任意のクリップボード書き込みを変換した証拠ではありません。

## Fixture setup

Run the verification with the fixed HTML fixtures:

```powershell
node scripts/verify-copy-paths.mjs --check --method both --report copy-verification.json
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
- Use the same **Format** and **Line break** settings requested for each case.

## Terms used by the script

- **Quick copy** means automatic copying triggered by the extension toolbar
  button or a keyboard shortcut. It uses the saved popup processing settings
  and the toolbar collection scope from the Options page.
- **Popup copy** means copying with the popup's **Copy** button. It uses the
  settings currently selected in the popup.
- **Format** means the output format shown in the popup, such as CSV or JSON.
- **Line break** means the output newline setting in the popup: LF, CRLF, or CR.
- **JSON result report** means the optional machine-readable file named by
  `--report`. It contains case settings, expected text, actual clipboard text,
  and PASS/FAIL status.

## List expected output

From the repository root, list the 27 format and line-break combinations:

```powershell
node scripts/verify-copy-paths.mjs --list
```

Each case is printed in three labeled lines:

```text
Format: CSV (csv)
Line break setting: CRLF
Expected clipboard text: "<JSON-escaped text>"
```

LF, CRLF, and CR are shown as JSON escape sequences such as `\n`, `\r\n`,
and `\r`.

The matrix can be narrowed:

```powershell
node scripts/verify-copy-paths.mjs --list --format csv
node scripts/verify-copy-paths.mjs --list --line-break CRLF
node scripts/verify-copy-paths.mjs --list --format json --line-break LF
```

Supported formats are `url`, `csv`, `tsv`, `json`, `markdown-link`,
`markdown-list`, `markdown-table`, `html-link`, and `html-list`.

## Terminal colors

When standard output is an interactive terminal:

- Headings are bold and cyan.
- Format, line-break, scope, route, setup block, and report values are bold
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
node scripts/verify-copy-paths.mjs --list --no-color
```

## Run interactive verification

Run all Quick copy and Popup copy cases:

```powershell
node scripts/verify-copy-paths.mjs --check --method both --report copy-verification.json
```

The script uses a setup block as the large unit and copy routes as the small
unit:

1. One setup block contains one **Format** and one **Line break** combination.
2. Set the popup **Format** radio button once and set
   **Other Options > Line break** once.
3. With those settings unchanged, check the requested copy routes:
   Quick copy, Popup copy, or both.
4. For a Quick copy route, trigger the extension toolbar button or a keyboard
   shortcut. Quick copy uses the settings saved in the popup and the toolbar
   collection scope from the Options page.
5. For a Popup copy route, open or keep open the popup and click **Copy**.
   Popup copy uses the settings currently selected in the popup.
6. Return to the terminal and press Enter after each copy route.

When `--method both` is used, Format and Line break are changed once per setup
block, while Quick copy and Popup copy are checked consecutively.

The script reads the raw Windows `CF_UNICODETEXT` data through Win32
`GetClipboardData` and compares it exactly with the generated expected text.
It does not use a clipboard helper that could normalize line endings while
reading.

## Interpret the result

`PASS` means that the clipboard text and its LF, CRLF, or CR characters match
the expected value.

`FAIL` means that at least one character or line-break sequence differs. The
terminal prints both the expected and actual JSON-escaped values.

On Windows, Chromium's Blink `SystemClipboard::WritePlainText` normalizes
plain-text line endings to CRLF before sending the write to the browser
clipboard host. The direct API probe reproduced this behavior: LF and CR
became CRLF, while CRLF remained unchanged. This identifies the Chromium
clipboard path as the conversion point; it is not evidence that Windows
rewrites arbitrary clipboard writes. The Windows implementation of
`pyperclip.paste()` reads `CF_UNICODETEXT` without normalizing the returned
text, which is consistent with the earlier pyperclip observation.

A `FAIL` for LF or CR is expected for Chrome on Windows because this
normalization occurs in Chromium before the native plain-text write.

The final summary reports the number of passed cases. The process exits with
a nonzero status when one or more cases fail.

Use `--report` to save machine-readable results:

```powershell
node scripts/verify-copy-paths.mjs --check --method both --report copy-verification.json
```

The report contains source-route self-checks and the complete case results,
including expected text, actual text, and pass/fail status.

## Narrowed runs

Check one copy route:

```powershell
node scripts/verify-copy-paths.mjs --check --method quick
node scripts/verify-copy-paths.mjs --check --method popup
```

Check one format or line-break value:

```powershell
node scripts/verify-copy-paths.mjs --check --method both --format csv
node scripts/verify-copy-paths.mjs --check --method both --line-break CRLF
```
