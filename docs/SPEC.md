Specification - Quick Copy URLs

# Overview

Quick Copy URLs is a Chrome extension that collects URLs and titles from open tabs and copies them to the clipboard.

Use a keyboard shortcut or the toolbar button to collect tab information. The popup lets the user review, format, and edit the output before copying.

## Design principles

1. **Pass-through by default.** The extension outputs the collected `tab.url` and `tab.title` exactly as received, except for escaping required by the selected format. It does not trim, normalize, decode, filter, deduplicate, or reorder anything unless the user turns the corresponding option on.
2. **Processing is opt-in.** Features aimed at specific use cases (filters, decoding, duplicate removal, sorting) are options and are off by default.
3. **Escape to preserve structure and compatibility.** The formatter uses escaping or quoting when needed to preserve the selected format's structure. It may also add redundant escaping that is not required by the format's basic syntax, to improve compatibility with software that processes or displays the output. A format's limitations may prevent a parser or rendered preview from reproducing the original string exactly.
   When the original data cannot be represented directly, an alternative representation is allowed. Intentional redundant escaping is listed under [Redundant escaping](#redundant-escaping).
4. **Unrepresentable information is stated.** Where a format cannot represent some information, the loss is listed under [Known limitations](#known-limitations) as expected behavior.

## Features

- Quick collection and copying with a keyboard shortcut or the toolbar button.
- Collection scopes for the current tab, selected tabs, the current tab group, the current window, or all open tabs.
- Live output preview when the collection scope, output format, or another processing option is changed.
- Plain URL list, TSV, CSV, JSON, Markdown link/list/table, and HTML link/list output formats.
- Optional blank URL, special URL, and duplicate URL filtering.
- Optional percent-encoded character decoding.
- Standard and natural URL sorting, plus reverse order.
- Optional formula mitigation for TSV and CSV output.
- An option to copy empty output.
- An option to use `pendingUrl` when `tab.url` is empty or unavailable.
- Direct editing and correction of the generated output in the popup.
- A line count in the message area while manually editing.
- Confirmation feedback with a yellow, briefly flashing status background after output or copy actions.
- Compact and detailed popup views.

## Default settings

| Setting                                                         | Default        |
|-----------------------------------------------------------------|----------------|
| View mode                                                       | Detail         |
| Collection scope                                                | Selected tabs  |
| Output format                                                   | Plain URL list |
| Blank URL filter                                                | Off            |
| Special URL filter                                              | Off            |
| Duplicate URL filter                                            | Off            |
| Duplicate URL filter: ignore case of percent-encoded hex digits | Off            |
| URL decoding                                                    | Off            |
| Sort mode                                                       | None           |
| Reverse order                                                   | Off            |
| Formula mitigation                                              | Off            |

With these defaults, all records are output in collection order without removing any records. Plain URL list outputs each collected `tab.url`; other formats output the collected values as-is except for escaping required by the selected format.

## Quick copy

A Quick copy is one indivisible operation: it collects tab records, applies the stored processing and formatting options, copies the result, and opens the popup with that result. There is no operation that only opens the popup, opens it without processing data, or redisplays a previous result. If the popup cannot be displayed, Quick copy copies the result and ends.

Quick copy copies in the background through the offscreen document. Popup copy copies inside the popup. Both copy actions must write the same text to the clipboard after normalizing line breaks to LF.

The Quick copy result is passed to the popup once when the popup appears and is not persisted. If the popup is already open in the same window, Quick copy replaces the displayed result and manual edits. The popup shows the processing settings used to generate that result, including the effective collection scope.

Quick copy uses the saved popup processing settings. If a keyboard shortcut specifies a scope, that scope overrides the saved popup scope for that operation. The toolbar button uses the scope configured on the Options page. The effective scope is the scope used to collect records and is shown in the popup for the result.

Each collection scope can be assigned a keyboard shortcut on Chrome's extension shortcuts page.

The Options page can use the scope from the most recent popup setting change or Quick copy. A scope specified by Quick copy is recorded as the most recent scope when the popup is displayed.

## Collection scopes

| Scope             | Tabs collected                      |
|-------------------|-------------------------------------|
| Current tab       | The current tab only                |
| Selected tabs     | Tabs selected in the current window, including the active tab if it is selected |
| Current tab group | All tabs in the current tab group   |
| Current window    | All tabs in the current window      |
| All tabs          | All tabs in all windows             |

The origin window and active tab are determined by the operation:

| Operation                                    | Origin                                                    |
|----------------------------------------------|-----------------------------------------------------------|
| Quick copy from a shortcut or toolbar button | The window that received the operation and its active tab |
| A popup setting change or Refresh            | The window containing the popup and its active tab        |

For Current tab group, when the active tab does not belong to a group, the behavior is the same as Current tab: collect that tab rather than an empty result.

When All tabs is used, window order is unspecified (unverified) and tab order follows the browser's tab order within each window. Whether incognito windows are included depends on whether the extension is allowed in incognito mode (unverified).

### URL collection

By default, the collector reads `tab.url` only. An Options setting can enable `pendingUrl` as a fallback. The setting is off by default.

- When enabled, use `pendingUrl` only when `tab.url` is an empty string or undefined.
- When disabled, or when both values are unavailable, set the record URL to an empty string.
- A title missing from `tab.title` is represented as an empty string.

An empty URL is subject to the Blank URL filter.

## Copy results

Every Copy action uses the formatted or manually edited text as the copy target and replaces the previous clipboard contents unless the output is empty and the Options setting disables copying empty output.

- With no manual edits, the copy target is the generated text.
- With manual edits, the copy target is the text currently in the text area.
- Immediately before writing, all CRLF, CR, and LF sequences in the copy target are normalized to LF. This shared normalization is used by Quick copy and Popup copy and does not change the text area or generated text.
- Copy confirmation messages and manual-edit line counting are defined in [Copy status and animation](#copy-status-and-animation).
- Copying an empty output is governed by [Empty output](#empty-output).

The output for zero records is defined per format in [Output Formats](#output-formats). Empty-output handling tests the actual copy-target string, not the record count:

| State | Record count | Plain URL list result | Empty string? |
|-------|-------------:|-----------------------|---------------|
| No records | 0 | Empty string | Yes |
| One record with an empty URL | 1 | One LF record terminator | No |
| JSON with no records | 0 | `[]` followed by LF | No |

Therefore, zero records are not necessarily an empty copy target, and one empty-URL record is not an empty copy target.

### Empty output

Before copying, the actual copy-target string is tested. If it is empty, Options controls whether to copy it:

- Enabled (default):
  - With no manual edits, copy the empty string; the confirmation is defined in [Copy status and animation](#copy-status-and-animation).
  - With manual edits, copy the empty string; the confirmation is defined in [Copy status and animation](#copy-status-and-animation).
- Disabled: do not write to the clipboard, show a warning in the popup status area, and leave existing clipboard contents unchanged.

The warning uses text and icon/button colors with sufficient contrast over the yellow status flash. No confirmation dialog is shown.

JSON output with zero records is `[]` and is not empty. Plain URL list with one empty URL record contains one line break and is not empty.

# Popup behavior

The popup's detailed view is the user-facing default. The HTML popup is initially compact to avoid a flash of the fully expanded UI while the popup is being initialized.

The popup, UI areas, and text area should be sized to avoid scrollbars where practical. The detailed view should show at least six lines of text in the text area. The compact view text area height is controlled by the Options setting.

The detail view exposes these controls:

- Collection scope (radio buttons)
- Output format (radio buttons)
- Sort mode: `None`, `Standard` (shown as `Alphabetic` in the current UI), or `Natural` (custom button with combo-box-like popover)
- Reverse order (togglable button)
- Blank URL filter (check box)
- Special URL filter (check box)
- Duplicate URL filter (check box)
  - With the sub-option to ignore the case of percent-encoded hex digits. The sub-option is available only while the duplicate filter is on.
- URL decoding (check box)
- Formula mitigation (enabled only for TSV and CSV)
- Settings button
- Refresh (button)
- Copy (button)
- Edit-state label and Reset edits button (when manual edits are present)

Changing any collection or output setting updates the displayed text immediately. Settings changes do not copy the text automatically.

The text area is editable in both views. Switching between views preserves the edited text.

The compact view contains only the message area, Settings button, view-switch button, text area, and, when present, the manual-edit label and Reset edits button. It does not contain Copy or Refresh.

Chrome controls popup lifetime. On Chrome 159.0.8154.112 for Windows 10, switching to another tab in the same Chrome window closed the popup. Switching to a tab in another Chrome window did not close an existing popup, and a popup could be opened in multiple windows at the same time. Clicking the extension button in the Chrome toolbar also closed an existing popup. The extension does not prevent or reverse these browser-controlled close actions.

### Manual edits

The popup is in a manual-edit state when the text area's value differs from the generated text after normalizing CRLF, CR, and LF in both values to LF. Restoring the text to the generated text clears the state.

Only line-ending sequences are normalized for this comparison. Whitespace is not trimmed, and no other character transformations are applied:

```text
Generated: A\r\nB
Edited:    A\nB
Result:    Not in manual-edit state

Generated: A\nB
Edited:    A \nB
Result:    In manual-edit state
```

While manual edits are present, controls that generate text from records are locked: collection scope, output format, sort mode, reverse order, Blank URL filter, Special URL filter, Duplicate URL filter and its sub-option, URL decoding, formula mitigation, and Refresh.

The Copy button, view-switch button, and Reset edits button remain available. The label and reset action behave the same in compact and detailed views.

Reset edits replaces the text area with the most recently generated text and unlocks the controls.

A Quick copy always discards manual edits and replaces them with the new result. Manual edits cannot be safely converted back into URL and title records, so settings changes must not discard them; instead, the controls are locked and a Reset edits action is provided. This avoids interruption by a confirmation dialog.

While manual editing is active, the message area shows the text area's line count (see [Copy status and animation](#copy-status-and-animation)).

### Copy status and animation

The message area is updated when an action changes output or copies text:

| Previous action                              | Message                                                                                                                   |
|----------------------------------------------|---------------------------------------------------------------------------------------------------------------------------|
| Quick copy that copied                       | `Copied N records` (`Copied 0 records` for empty output; `Copied 1 record` for one record)                               |
| Quick copy where empty output was not copied | Warning                                                                                                                   |
| Setting change that regenerates output       | `Formatted N records` (`Formatted 1 record` for one record)                                                               |
| Refresh                                      | `Formatted N records` (`Formatted 1 record` for one record)                                                               |
| Popup copy without manual edits              | `Copied N records` (`Copied 0 records` for empty output; `Copied 1 record` for one record)                               |
| Popup copy with manual edits                 | `Copied N lines` (`Copied 0 lines` for empty text; `Copied 1 line` for one line)                                          |
| Popup copy where empty output was not copied | Warning                                                                                                                   |
| Manual editing                               | Show a message with the current line count, distinct from `Copied N lines`; update on each input without the yellow flash |
| Reset edits                                  | `Formatted N records` (`Formatted 1 record` for one record); manual-editing status is cleared                             |

Manual-edit line count uses CRLF, CR, and LF as line separators. Trailing line breaks do not create another line: `a⏎b⏎` and `a⏎b` are 2 lines, empty text is 0 lines, and `⏎` is 1 line.

The status background flashes yellow and fades to transparent over several seconds after operations that generate output and copy operations, except for manual-edit input updates. It is not a persistent badge or notification.

The status message is exposed as a polite live region using `role="status"` and `aria-live="polite"`.

When manual editing ends by restoring the generated text or using Reset edits, the message returns to `Formatted N records` (`Formatted 1 record` for one record).

# URL Processing

This section describes how tab URLs are collected, filtered, decoded, compared, and ordered. Decoding improves readability by decoding selected percent-encoded characters while keeping URL delimiters and other potentially significant characters encoded. It is not a URL security check.

> **Note:** In the Chrome versions tested, `tab.title` and `tab.url` did not contain control characters or special whitespace, presumably because Chrome normalizes them internally. This is not guaranteed by the extension API, so the handling described here is kept as a safeguard.

## Processing flow

The following collection and generation steps run for Quick copy, when a setting change reprocesses records, and on Refresh. The final copy step runs only for a copy action:

1. **Collect:** Read each tab's URL and title in the selected collection scope. A missing `title` is an empty string. By default, `tab.url` is collected exactly as received. If the `pendingUrl` fallback is enabled, use `pendingUrl` only if `tab.url` is an empty string or undefined. Otherwise, missing URLs are empty strings.
2. **Filter:** When enabled, remove blank URLs and special URLs. Filters only judge a record; they never modify it.
3. **Decode:** When enabled, decode supported percent-encoded characters in the URL string.
4. **Remove duplicates:** When enabled, keep the first record for each comparison key.
5. **Sort and reverse:** Apply the selected sort mode, then reverse the result if requested.
6. **Format:** Apply only the escaping required to preserve the selected format's structure, then join the records with LF line breaks. The stored records are not modified, and URL decoding does not run again.
7. **Copy:** Immediately before writing to the clipboard, normalize all line breaks in the copy target to LF, then write the result.

Changing the collection scope starts a new collection. Changing other settings reprocesses the most recently collected raw tab records. Refresh collects the tabs again.

The URL string used for duplicate comparison and sorting is the string that will be output, that is, the URL after the optional decoding step.

## No URL normalization

The extension does not parse and re-serialize URLs for output. Chrome already provides `tab.url` in serialized form, and a second pass through the `URL` constructor could change it (for example by removing tab, LF, and CR characters). URLs are output as received. The browser's `URL` parser is used only to judge the scheme in the special URL filter.

Trimming is used only to judge whether a URL is blank. It is never applied to the output.

Control characters are never deleted by the extension. The Plain URL list passes them through unchanged. Other formats preserve or escape them according to their format rules (see [Output Formats](#output-formats)).

## Blank URL filter

When enabled, the filter removes records whose URL is an empty string or consists only of whitespace, as judged by `String.prototype.trim()`. Titles are not considered.

## Special URL filter

When enabled, the filter removes records for which a scheme other than `http:` or `https:` can be determined.

Examples include `chrome://...`, `chrome-extension://...`, `file://...`, `about:...`, and `javascript:...`. These are examples, not an exhaustive list; any determinable scheme other than `http:` or `https:` is excluded.

The scheme is judged by parsing the URL with the browser's `URL` constructor. If parsing fails, no scheme can be determined and the record is kept. This is an exceptional fallback and is not expected for normal Chrome tab URLs.

An empty URL also cannot be parsed and is not removed by this filter. Blank URL filtering and Special URL filtering are independent: enable both if empty URLs should be removed.

## URL decoding

Decoding is applied to the URL string as a whole, including its path, query, and fragment. It works on the string alone and does not depend on whether the URL can be parsed. It improves readability by decoding selected percent-encoded characters while keeping URL delimiters and other potentially significant characters encoded. A literal `+` is never treated as a space.

Only complete, valid UTF-8 percent-encoded sequences are considered:

- Unreserved ASCII characters are decoded: `A-Z`, `a-z`, `0-9`, `-`, `.`, `_`, and `~` (the unreserved characters defined by [RFC 3986](https://www.rfc-editor.org/rfc/rfc3986)).
- Non-ASCII characters are decoded unless they have a Unicode general category beginning with `C` (Other) or `Z` (Separator), or have the `Default_Ignorable_Code_Point` property. Format characters such as bidirectional controls therefore stay encoded.
- The category and default-ignorable exclusions do not apply to code points that form part of a complete RGI Emoji sequence. This permits required joiners, variation selectors, and emoji tag characters within a recognized sequence. The sequence is checked in the complete URL text, including surrounding Unicode characters; an isolated joiner or selector remains encoded.
- These Unicode properties and RGI Emoji sequences currently refer to [Unicode 18.0 and Emoji 18.0 (UTS #51)](https://www.unicode.org/reports/tr51/tr51-31.html) (unverified). Updating the Unicode version can change decoding results.

The RGI Emoji exception is retained so complete emoji sequences can be shown as users expect, rather than leaving some of their characters percent-encoded.

On Chrome 159.0.8154.112 for Windows 10, clipboard tests confirmed that Decode URLs outputs `%23️⃣` for `%23%EF%B8%8F%E2%83%A3`, `*️⃣` for `%2A%EF%B8%8F%E2%83%A3`, and `1️⃣` for `1%EF%B8%8F%E2%83%A3`. The encoded `#` remains encoded because it is a URL delimiter. These tests verify the observable output only; they do not establish Unicode 18.0 RGI Emoji matching or which text representation such matching would inspect.

Delimiters, spaces, and characters that could interfere with output remain percent-encoded. Percent-encoded sequences that are not decoded keep their original hex digit case (`%2f` stays `%2f`). Decoding does not detect visually confusable characters. Internationalized hostnames that Chrome provides as Punycode (`xn--…`) are not converted back to Unicode. Examples:

| Input                   | Output  | Reason                                                |
|-------------------------|---------|-------------------------------------------------------|
| `%E3%81%82`             | `あ`    | Ordinary non-ASCII character                          |
| `%23%EF%B8%8F%E2%83%A3` | `%23️⃣`   | The encoded `#` delimiter stays encoded               |
| `%2A%EF%B8%8F%E2%83%A3` | `*️⃣`     | Decoded keycap sequence                               |
| `1%EF%B8%8F%E2%83%A3`   | `1️⃣`     | Decoded keycap sequence                               |
| `%41`                   | `A`     | Unreserved ASCII character                            |
| `%20`                   | `%20`   | Space                                                 |
| `%2F`                   | `%2F`   | URL delimiter                                         |
| `%2520`                 | `%2520` | `%25` remains encoded, preventing double decoding     |
| `%E3%81%82%FF`          | `あ%FF` | Valid characters decode; invalid byte remains encoded |

Decoding is not reversible: after decoding, `%41` and a literal `A` cannot be told apart. The decoded string follows IRI-style notation and is not guaranteed to be a valid URI in the strict sense.

### Invalid input

Only complete, valid UTF-8 sequences are decoded. Invalid or incomplete sequences remain in their original percent-encoded form; valid sequences before or after them can still be decoded.

A percent sign (`%`) must be followed by two ASCII hexadecimal digits to form an encoded byte. If it is not, the `%` and the next two characters are copied unchanged, then scanning resumes after those characters. If fewer than two characters remain, the remainder is copied unchanged. For example, `%2%35` stays `%2%35`: `%2%` is not a valid escape, so these three characters are copied unchanged. Decoding resumes at `35`, and the overlapping `%35` is not decoded.

This forward-only rule keeps the malformed portion unchanged instead of reinterpreting an overlapping escape inside it.

## Duplicate comparison

When enabled, the first record for each comparison key is kept, and later records with the same key are removed, regardless of their titles. The comparison key is derived from the URL string that will be output (after optional decoding). The comparison key is used only for comparison and is never output. The first record is retained, and its URL is output according to the normal URL-processing rules: after optional decoding, with no additional normalization.

The comparison key is exact by default. Two URLs are duplicates only if their strings are identical, including scheme/host case and hexadecimal-digit case in percent-encoded bytes. `%2f` and `%2F` are therefore different URLs. [RFC 3986](https://www.rfc-editor.org/rfc/rfc3986) treats them as equivalent, but some servers and signed URLs distinguish them, so the default does not merge them.

The sub-option **Ignore case of percent-encoded hex digits** changes the key as follows:

| Mode                  | Comparison key                                                               |
|-----------------------|------------------------------------------------------------------------------|
| Exact (default)       | The URL string                                                               |
| Ignore hex digit case | The URL string with every match of `%[0-9A-Fa-f]{2}` converted to upper case |

Only the matched three characters are converted. The rest of the string, such as paths, queries, fragments, and scheme/host case, stays case-sensitive. URLs are not normalized.

This duplicate-key conversion is intentionally different from URL decoding. Decoding scans forward and leaves malformed text such as `%2%35` unchanged, while duplicate-key matching can independently find a later valid `%XX` sequence within the same string.

Unicode normalization (NFC/NFKC) is not applied before comparison. Visually identical strings with different Unicode code-point sequences may be treated as different URLs.

## Sorting and reverse order

Sorting compares the URL strings that will be output (after optional decoding). Sorting is stable: records whose URLs compare equal keep their relative order.

- **None:** Preserve collection order.
- **Standard:** Compare URL strings with a simple string comparison, in the order of UTF-16 code units, as the JavaScript `<` operator and the default `Array.prototype.sort()` do. The comparison is locale-independent and case-sensitive, which suits URL strings, including case-sensitive encodings such as Base64url. For ASCII-only strings the result is identical to code point order. For other text it differs from code point order in one case: a character outside the Basic Multilingual Plane (such
  as an emoji, represented by a surrogate pair) sorts before a character in the range U+E000–U+FFFF (such as fullwidth Latin letters or halfwidth katakana).
- **Natural:** Compare URL strings from left to right.
  - Where both strings have a run of ASCII digits (`0`-`9`) at the current position, compare the two whole runs by numeric value. A run of any length is compared by value, not limited by the range of a number type. For example, `page2` comes before `page10`. If the values are equal, comparison continues after both runs.
  - When equal-valued digit runs have different lengths (for example, `a01` and `a1`), each string continues from the end of its own digit run and comparison proceeds. Only if no difference is found by the end are the whole strings compared using Standard order.
  - In any other case, compare the two characters by UTF-16 code unit, as in Standard. A string that is a prefix of the other comes first.
  - The comparison is locale-independent and case-sensitive.

Reverse order is applied after sorting. It reverses the entire resulting list, including the relative order of records with equal URLs. With `None`, it reverses the original collection order.

For example:

```text
Before sorting:
A: https://example.com/1
B: https://example.com/1
C: https://example.com/2

After stable sorting:
A
B
C

After reverse order:
C
B
A
```

# Output Formats

This section describes record separators and format-specific escaping. Escaping preserves the selected output format's structure; it does not change the stored tab records or run URL decoding again. A character is escaped only when leaving it as is would break the format or change how it is displayed.

> **Note:** In the Chrome versions tested, `tab.title` and `tab.url` did not contain control characters or special whitespace, presumably because Chrome normalizes them internally. This is not guaranteed by the extension API, so the handling below is kept as a safeguard.

## Formats and record separators

| Format          | Output                                                |
|-----------------|-------------------------------------------------------|
| `url`           | One URL per record                                    |
| `tsv`           | `title<TAB>url` per record, no header row             |
| `csv`           | `title,url` per record, no header row                 |
| `json`          | A JSON array of objects with `title` and `url` fields |
| `html-link`     | `<a href="url">title</a>` per record                  |
| `html-list`     | `<li><a href="url">title</a></li>` per list item      |
| `markdown-link` | `[title](url)` per record                              |
| `markdown-list` | `- [title](url)` per record                            |
| `markdown-table`| `| title | url |` per record after the header          |

For `html-link`, `html-list`, `markdown-link`, `markdown-list`, and `markdown-table`, an empty title is replaced by `Untitled`. The replacement is applied only to the generated output title and does not modify the stored tab title.

Example for an empty title:

```text
tab title: ""
url: "https://example.com"

markdown-link: [Untitled](https://example.com)
html-link: <a href="https://example.com">Untitled</a>
markdown-list: - [Untitled](https://example.com)
markdown-table: | Untitled | https://example.com |
html-list: <li><a href="https://example.com">Untitled</a></li>
```

### Clipboard line endings

Generated structural line breaks use LF. Immediately before clipboard output, the extension normalizes every CRLF, CR, or LF in the copy target to LF. This applies to generated text, data-derived line breaks, and manually edited text; the text area itself is not changed.

The browser and operating system determine the final native clipboard representation. Chromium's Windows [`SystemClipboard::WritePlainText`](https://github.com/chromium/chromium/blob/main/third_party/blink/renderer/core/clipboard/system_clipboard.cc) calls [`NormalizeLineEndingsToCrLf`](https://github.com/chromium/chromium/blob/main/third_party/blink/renderer/platform/wtf/text/line_ending.cc), so plain-text clipboard data on Windows is CRLF regardless of the LF input. Other operating systems have not been verified. The extension does not offer a line-ending selection because it cannot guarantee the final clipboard representation across platforms.

### Output for zero records

Zero records are formatted by the same logic as any other number of records:

- `url`, `tsv`, `csv`, `html-link`, `markdown-link`, `markdown-list`: an empty string, because no record means no record terminator.
- `markdown-table`: the header and separator lines.
- `html-list`: `<ul>` and `</ul>` with an LF structural break.
- `json`: `[]` followed by LF.

### Line breaks in data

Each record normally occupies one line, because tab titles and URLs do not normally contain line breaks. If one does appear:

- `url`: Control characters and line breaks are passed through unchanged.
- TSV / CSV: The field is quoted, so the record may span multiple lines.
- JSON: The characters are escaped.
- HTML / Markdown: CR and LF characters in a title are written as character references, so the record stays on one line.

## Format-specific escaping

### Plain URL list

Output the URL without a title. Do not escape or normalize the URL; output `tab.url` unchanged, including control characters and line breaks.

### TSV

Quote a field if it contains a double quote (`"`), tab (`\t`), carriage return (`\r`), or line feed (`\n`). Double each double quote inside a quoted field (`""`). The tab is the field delimiter. Do not percent-encode control characters in URL fields; preserve them as field data.

Quoted fields preserve embedded delimiters and line breaks as field data for quote-aware parsers. TSV quoting follows Excel and Google Sheets conventions.

### CSV

Quote a field if it contains a comma (`,`), double quote (`"`), carriage return (`\r`), or line feed (`\n`). Double each double quote inside a quoted field (`""`). The comma is the field delimiter. Do not percent-encode control characters in URL fields; preserve them as field data.

Quoted fields preserve embedded delimiters and line breaks as field data for quote-aware parsers. CSV quoting is intended for spreadsheet applications. Command-line tools such as `cut` and `awk` do not interpret quoted fields.

### JSON

Use standard JSON escaping for control characters (U+0000–U+001F), double quotes (`"`), and backslashes (`\`). Lone surrogate code units are escaped using their four-digit hexadecimal code unit values (e.g. `\uD800`). This escape preserves the original code unit within the JSON string. Output a JSON array of objects whose properties appear in the order `title`, `url`, indented by two spaces. Structural line breaks use LF.

### HTML links

- In the double-quoted `href` attribute, escape `&`, `<`, `>`, and `"` as `&amp;`, `&lt;`, `&gt;`, and `&quot;`.
- In link text, escape `&`, `<`, and `>` the same way.
- In the URL, write ASCII control characters (U+0000–U+001F and U+007F) as decimal numeric character references (`&#N;`). The attribute value then decodes to the original characters.
- In the title, write each CR and LF character as `&#13;` and `&#10;`. This title-specific line-break handling does not apply the URL attribute's control-character rule. No other control-character preprocessing is applied to titles.

### Markdown links

Special characters are written as decimal numeric character references (`&#N;`), not backslash escapes. Backslash escapes are not reliably supported by viewers that do not fully follow CommonMark. There is a Chrome extension Markdown viewer that is observed to display backslashes in link syntax literally, without unescaping them. Numeric character references are rendered as the original character.

The generated Markdown source, the link destination interpreted by a CommonMark parser, and the result displayed or acted on by an individual viewer are separate stages. The rules below define the generated source. They do not guarantee that parsing or a particular viewer restores the original URL string, including for spaces, ASCII control characters, or entity-shaped sequences. Balanced parentheses are left in the generated destination; unmatched parentheses are represented using numeric character references.

An *entity-shaped* sequence is a `&` followed by one of the following: a letter and then letters or digits and `;` (`&copy;`), `#`, decimal digits, and `;` (`&#38;`), or `#`, `x` or `X`, hexadecimal digits, and `;` (`&#x26;`). Because a viewer would turn these into a different character, the `&` that starts them is converted to `&#38;`. A `&` that is not part of an entity-shaped sequence (such as the ones in `?a=1&b=2`) is output as it is, which keeps query strings readable.

In link text (the tab title), convert:

- `\`, `` ` ``, `*`, `_`, `[`, `]`, `<`, `>`, and `~`.
- The `&` of an entity-shaped sequence.
- Each CR and LF character, as `&#13;` and `&#10;`. This keeps the record on one line and prevents a blank line or block syntax from breaking the list item.

In link destinations (the URL), convert:

- `\`, `<`, `>`, and spaces.
- ASCII control characters (U+0000–U+001F and U+007F).
- The `&` of an entity-shaped sequence.
- Parentheses that are not part of a balanced pair. Parentheses are matched from left to right with a stack: each `)` pairs with the nearest unmatched `(` before it. Paired parentheses are left as they are, so URLs such as `https://en.wikipedia.org/wiki/Foo_(bar)` stay readable. Unpaired `(` and `)` are converted. Pairs nested more than 32 levels deep are treated as unpaired.

Examples:

| Field | Input                                     | Output                             |
|-------|-------------------------------------------|------------------------------------|
| Title | ``a_b [c]``                               | `a&#95;b &#91;c&#93;`              |
| Title | `Q&A`                                     | `Q&A`                              |
| Title | `AT&amp;T`                                | `AT&#38;amp;T`                     |
| URL   | `https://example.com/?a=1&b=2`            | unchanged                          |
| URL   | `https://example.com/?a=&lt;b`            | `https://example.com/?a=&#38;lt;b` |
| URL   | `https://en.wikipedia.org/wiki/Foo_(bar)` | unchanged                          |
| URL   | `https://example.com/a)b`                 | `https://example.com/a&#41;b`      |
| URL   | `https://example.com/a b`                 | `https://example.com/a&#32;b`      |

The output is intended to follow [CommonMark 0.31.2](https://spec.commonmark.org/0.31.2/) link syntax. See [Known limitations](#known-limitations) for the limits of guarantees about interpreted destinations and viewer behavior.

## Redundant escaping

The following escaping is intentional redundancy, added to improve compatibility with output-processing software:

- HTML `href` attributes: `&lt;` and `&gt;` are used even though these characters do not end a double-quoted attribute value.
- HTML link text: `&gt;` does not start markup, but is escaped for compatibility with viewers that handle it inconsistently.
- Markdown link text: `&#95;` is used for every underscore, including word contexts where CommonMark would display it literally, to preserve literal underscores across viewers with differing parsing behavior.
- Markdown link text: `&#62;` and `&#126;` are not required by CommonMark link syntax, but are used for compatibility with viewers that treat `>` or `~` specially.
- Markdown link destinations: `&#60;` is required only when `<` is the first character of a destination; escaping later `<` characters and all `>` characters is redundant in CommonMark and is retained for compatibility with viewers that handle them inconsistently.

## Formula mitigation

For TSV and CSV output only, an optional formula-mitigation setting is a Boolean on/off option. It is off by default and is not a transformation of the stored title or URL.

The option applies a leading single quote to both the title and URL fields when the field starts with `=`, `+`, `-`, `@`, a tab (U+0009), or a carriage return (U+000D). It does not alter fields with other leading characters. For example, `=SUM(1,1)` becomes `'=SUM(1,1)`. Excel and Google Sheets showed different visible apostrophe behavior: Excel retained the apostrophe visibly in the tested TSV and imported CSV cases, while Google Sheets hid the leading apostrophe. CSV and TSV quoting remains in effect, so field delimiters and embedded line breaks are handled by the existing quote rules.

The option is intended to reduce formula interpretation in spreadsheet applications. It does not make the stored data recoverable after formatting, because the added character cannot be distinguished from original data.

# Known limitations

The following information cannot be represented, or is changed, in some situations. This is expected behavior.

**Data processing options**

- **Duplicate removal:** Records after the first one for each key are removed, including records with different titles.
- **URL decoding:** The original encoded form is not recoverable (`%41` and `A` become identical). The result depends on the Unicode version used by the extension.
- **Unicode normalization:** It is not applied. Visually identical strings with different code point sequences are treated as different in comparison and sorting.
- **Standard sort:** Standard order follows UTF-16 code units, so it can differ from code point order for characters outside the Basic Multilingual Plane (see [Sorting and reverse order](#sorting-and-reverse-order)).

**Format-specific**

- **Plain URL list:** Control characters and line breaks are written without encoding. Line-oriented tools can misinterpret record boundaries.
- **HTML / Markdown:** The NUL character (U+0000) written as `&#0;` is interpreted by HTML and CommonMark as U+FFFD, so it cannot be represented.
- **HTML / Markdown:** A line break in a title is output as a character reference. Rendered output shows it as ordinary whitespace, while the underlying text keeps the line break.
- **Markdown:** An empty title produces a link with no visible text in the rendered preview.
- **Markdown:** The generated Markdown source does not guarantee that a CommonMark parser or an individual viewer will restore or act on the original URL string. Viewers that do not follow CommonMark may display some constructs differently.
- **TSV / CSV:** Quoted fields are interpreted only by quote-aware parsers. A title beginning with `=`, `+`, `-`, or `@` can be evaluated as a formula when the output is pasted into a spreadsheet application. The extension does not alter titles unless Formula mitigation is enabled.
- **Formula mitigation:** Added leading quote characters cannot be distinguished from original data.
- **Empty output:** JSON with zero records is `[]`, and Plain URL list with one empty URL record contains a line break, so neither is considered empty.
- **Decoding:** ZWNJ, ZWJ, and CJK ideographic variation selectors remain percent-encoded unless they are part of a complete RGI Emoji sequence.
- **Decoding:** Decoding right-to-left text such as Hebrew or Arabic can change its apparent visual ordering across the URL.
- **Clipboard:** Text is written to the clipboard as UTF-8, so lone surrogate code units are replaced with U+FFFD. JSON output is not affected, because it escapes them as `\uXXXX`.

**Line breaks**

- Data-derived line breaks and structural line breaks are normalized to LF immediately before clipboard output. This also applies to manually edited text. The original CR, LF, or CRLF distinction is lost.
- JSON string line breaks are represented by `\n` escapes and are not affected by clipboard normalization. Normalization affects only actual line-break characters in the copied text.
- HTML and Markdown character references such as `&#13;` and `&#10;` remain character references and are not replaced.
- Plain URL list control characters are passed through; actual CR and LF characters are normalized to LF in the copied text.

# Settings and data storage

This section describes the settings available on the Options page and in the popup.

The Options page sets the collection scope used by the toolbar button, compact text area height, whether to copy empty output, and whether to use `pendingUrl` as a fallback. Popup settings are separate and are remembered automatically.

The toolbar scope option can use a specific scope or the scope used by the most recent popup setting change or scoped Quick copy. A scope specified by Quick copy is recorded when the popup is displayed.

Popup settings and Options are stored locally in Chrome storage:

| Area    | Item                            | Key                          | Type                                  | Default         |
|---------|---------------------------------|------------------------------|---------------------------------------|-----------------|
| Action  | View mode                       | `displayMode`                | `"detail" \| "compact"`               | `"detail"`      |
| Action  | Collection scope                | `tabScope`                   | scope string                          | `"highlighted"` |
| Action  | Output format                   | `format`                     | format string                         | `"url"`         |
| Action  | Blank URL filter                | `filterBlankUrls`            | boolean                               | `false`         |
| Action  | Special URL filter              | `filterSpecialUrls`          | boolean                               | `false`         |
| Action  | Duplicate URL filter            | `filterDuplicateUrls`        | boolean                               | `false`         |
| Action  | Duplicate hex-digit case option | `duplicateHexCase`           | boolean                               | `false`         |
| Action  | URL decoding                    | `decodeUrls`                 | boolean                               | `false`         |
| Action  | Sort mode                       | `sortMode`                   | `"none" \| "alphabetic" \| "natural"` | `"none"`        |
| Action  | Reverse order                   | `reverseMode`                | boolean                               | `false`         |
| Action  | Formula mitigation              | `formulaMitigation`          | boolean                               | `false`         |
| Options | Toolbar collection scope        | `actionButtonTabScope`       | scope string or `"last"`              | `"highlighted"` |
| Options | Compact text area height        | `compactTextareaHeightLines` | finite number, 1 through 20           | `3.0`           |
| Options | Copy empty output               | `copyEmptyOutput`            | boolean                               | `true`          |
| Options | Use `pendingUrl` fallback       | `usePendingUrl`              | boolean                               | `false`         |

In popup storage, `sortMode` value `"alphabetic"` corresponds to Standard sort (shown as `Alphabetic` in the current UI), and `tabScope` value `"highlighted"` corresponds to Selected tabs.

The key names in the table identify the stored settings. Migration aliases are implementation details; this specification does not prescribe a schema-version key.

When multiple popups are open, their in-memory UI state is independent. Chrome storage is overwritten in operation order and the last written value is used by newly opened popups. Existing popups do not subscribe to `chrome.storage.onChanged`.

Tab titles, URLs, processed records, manual edits, and Quick copy delivery data are held in memory only and are not saved to Chrome storage.

# Installation and privacy

The extension can be installed from the [Chrome Web Store](https://chromewebstore.google.com/detail/hlljojkfkmgeclcbjdkejlcllopienbk).

The minimum supported Chrome version is 127, the first version in which `chrome.action.openPopup` is available to general extensions. Between Chrome 118 and 126, this API is available only to policy-installed extensions ([Chrome action API](https://developer.chrome.com/docs/extensions/reference/api/action#method-openPopup)). Chrome versions without this support are not supported. If the popup cannot be displayed, Quick copy copies the result and ends without falling back to another invocation behavior.

The extension uses Manifest V3 and requests the following permissions:

- `tabs`: Read tab titles and URLs.
- `storage`: Save settings.
- `clipboardWrite`: Write text to the clipboard.
- `offscreen`: Copy text through the offscreen document for automatic copies triggered by keyboard shortcuts or the toolbar button.

It requests no host permissions and never reads page contents. It does not send collected URLs or titles to external services or analytics.

# Implementation notes

- The popup HTML initially sets `displayMode` to compact and later restores the stored user-facing view mode. This prevents the fully expanded UI from flashing briefly while stored settings are being loaded.
- Quick copy results are temporarily cached in a `Map` keyed by target tab ID. The cache is not stored in `storage` and is cleared when the Service Worker restarts or the target tab closes.
- Popup lifetime follows Chrome UI behavior. The observations recorded in [Popup behavior](#popup-behavior) do not describe a guarantee that every Chrome version or operating system will behave identically.

# Future considerations

These items are non-normative:

### Clipboard features

- Add MIME clipboard data for HTML output, with `text/html` alongside `text/plain`.

### Accessibility

- Add `prefers-reduced-motion` support.

### Localization

- Consider localization and message IDs.

### UI

- Consider UI copy finalization.

### Output format

- Consider TSV backslash escaping as an alternative selectable quoting mode.