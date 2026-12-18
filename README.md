# Quick Copy URLs

<a href="https://ko-fi.com/snowflake36u" target="_blank"><img src="docs/images/support_me_on_kofi_blue.png" height="44ex" alt="Support me on Ko-fi"></a>

<picture>
  <img src="docs/images/screenshot_default.png" style="border: 1px solid #d0d7de; width: 440px; max-width: 100%;">
</picture>

## About

Quick Copy URLs is a Chrome extension that collects URLs and titles from open tabs and copies them to the clipboard.

Use a keyboard shortcut or the toolbar button to collect tab information. You can review, format, and edit the output in the popup after/before copying it.

## Features

- **Quick collection and copying:** Collect and copy tab information with a keyboard shortcut or the toolbar button.
- **Flexible collection scopes:** Collect records from the current tab, selected tabs, the current tab group, the current window, or all open tabs.
- **Live output preview:** Change the collection scope, output format, and other options in the popup. The displayed output updates immediately.
- **Multiple output formats:** Generate a plain URL list, TSV, CSV, JSON, Markdown links, or HTML links.
- **Optional URL processing:** Filter blank, special, or duplicate URLs; decode selected percent-encoded characters; and sort or reverse the results.
- **Editable output:** Correct details or remove entries directly in the popup before copying.
- **Clear feedback:** See confirmation message shown with noticeable animation after each action.
- **Compact view:** Collapse the popup's settings to reduce clutter.

## Usage

### Quick copy

Use a keyboard shortcut or the toolbar button to collect tab records and copy them with your configured settings. The popup shows the output and a feedback message.

- **Keyboard shortcut:** Assign a shortcut to each collection scope on Chrome's extension shortcuts page.
- **Toolbar button:** Uses the collection scope selected on the Options page.

### Tab collection scopes

| Scope             | Tabs collected                      |
|-------------------|-------------------------------------|
| Current tab       | The current tab only                |
| Selected tabs     | Tabs selected in the current window |
| Current tab group | All tabs in the current tab group   |
| Current window    | All tabs in the current window      |
| All tabs          | All tabs in all windows             |

### Popup

The popup lets you adjust collection and output settings and preview the result before copying it.

- **Collection scope and output format:** Choose which tabs to collect and how to format the output. The displayed text updates immediately.
- **Sort:** Choose `None`, `Standard`, or `Natural` sorting.
- **Reverse order:** Reverse the collection order or the sorted result.
- **Decode URLs:** Decode supported percent-encoded sequences into readable characters.
- **Text area:** View and edit the formatted output. You can remove entries or correct details before copying.
- **Refresh:** Collect tab information again using the current settings.
- **Copy:** Copy the text currently displayed in the text area, including manual edits.

When you edit the text area manually, the setting controls are temporarily locked. This is because manual edits cannot be reliably converted back into the original URL and title records. To unlock the controls, reset your edits or run a new URL copy command. Both actions discard the manual edits.

Changing popup settings updates the displayed text but does not copy it automatically. Click **Copy** when you are ready to update the clipboard. This avoids repeated clipboard writes while you adjust settings.

### Collection and processing flow

Each new copy command triggered by a keyboard shortcut or the toolbar button collects tab records, processes them, and copies the result. The popup's **Refresh** button collects the tabs again and updates the output.

The processing steps are:

1. **Collect:** Read each tab's URL and title in the selected scope.
2. **Normalize URLs:** Trim surrounding whitespace, then parse and
   serialize each URL into a standard form. If a URL cannot be parsed,
   the trimmed text is kept as is.
3. **Filter URLs:** Remove blank URLs and/or special URLs when the
   corresponding filters are enabled.
4. **Decode URLs:** Decode supported percent-encoded sequences when enabled.
5. **Remove duplicates:** Remove records with duplicate URLs when enabled.
6. **Sort and reverse:** Apply the selected display order.
7. **Format:** Percent-encode any control characters left in URLs, then
   apply the selected format's escaping rules.
8. **Copy:** Copy the result when the command performs an automatic copy.
   In the popup, use **Copy** to copy the displayed text, including manual
   edits.

The popup reuses the tab records from the most recent collection:

- Changing the collection scope starts a new collection and processes the records again.
- Changing another setting reprocesses the existing raw tab records without collecting the tabs again.
- Clicking **Refresh** collects the tabs again and repeats the processing flow with the current settings.

## URL processing options

### Filters

You can enable the following filters in the popup:

- **Blank URLs:** Remove URLs that are empty after surrounding whitespace is trimmed.
- **Special URLs:** Remove browser-internal pages and non-web schemes, including:
  - `chrome://`, `chrome-extension://`, `devtools://`, `edge://`, `about:`, `data:`, `file:`, `javascript:`, `mailto:`, `tel:`, `ftp:`, `ws:`, `wss:`, and `blob:`. Note that this is not the same as the WHATWG "special schemes".
  - Scheme matching ignores letter case.
- **Duplicate URLs:** Keep the first record for each duplicate. See [Duplicate URLs](#duplicate-urls) for comparison details.

### URL normalization

Normalization gives each parseable URL a consistent form using the browser's `URL` constructor ([WHATWG URL Standard](https://url.spec.whatwg.org/)).
This keeps duplicate detection and sorting consistent. It does not check whether the destination exists.

- `https://example.com` → `https://example.com/`
- `HTTPS://Example.com:443/a/../b` → `https://example.com/b`

For details and parse-failure behavior, see
[SPEC.md](docs/SPEC.md).

### URL decoding

Decoding makes percent-encoded characters readable without changing the URL's structure. Only following character kinds are decoded:

- Unreserved ASCII characters (`A-Z a-z 0-9 - . _ ~`)
- Ordinary non-ASCII characters, including emoji
- Emoji sequences that need joiners or selectors

Following patterns stay encoded as is:

- Percent-encoding characters of URL delimiters, spaces, control, formatting, or separator characters
- Invalid or incomplete percent-encoding
- Punycode hostnames, that can be converted to Unicode
- Plus sign (`+`) which is often treated as a space

See [SPEC.md](docs/SPEC.md) for the full rules.

Only characters that are safe to show are decoded, so the URL's meaning and the output format are never changed:

| Input          | Output  | Why                                  |
|----------------|---------|--------------------------------------|
| `%E3%81%82`    | `あ`    | Ordinary character, decoded          |
| `%20`          | `%20`   | Space, kept                          |
| `%2F`          | `%2F`   | URL delimiter, kept                  |
| `%25`          | `%25`   | Percent sign, kept                   |
| `%2520`        | `%2520` | `%25` is kept, so no double decoding |
| `%0A`          | `%0A`   | Control character, kept              |
| `%E3%81%82%FF` | `あ%FF` | Invalid byte kept, the rest decoded  |

### Removing duplicate URLs

Duplicates are detected after normalization and optional decoding, and the first record for the records with "same" URL is kept. Hexadecimal digits in percent-encoded bytes are compared case-insensitively (`%2f` = `%2F`). Paths, queries, and fragments are otherwise case-sensitive.

For URLs that cannot be parsed, duplicates are compared as exact trimmed strings. See [SPEC.md](docs/SPEC.md) for details.

### Sorting and reverse order

Choose one of the following sort modes:

- **None:** Keep the order in which the tabs were collected.
- **Standard:** Sort URL strings by Unicode code point order.
- **Natural:** Sort numbers within URL strings by numeric value. For example, `page2` comes before `page10`.

The **Reverse order** option reverses the result after sorting. When sort mode is `None`, it reverses the original collection order.

See [SPEC.md](docs/SPEC.md) for processing details.

## Output formats

| Format         | Output                                                                              |
|----------------|-------------------------------------------------------------------------------------|
| URL list       | One URL per line                                                                    |
| TSV            | `title<TAB>url` per record, no header row                                           |
| CSV            | `title,url` per record, no header row                                               |
| JSON           | An array of objects with `title` and `url` fields, with indentation and line breaks |
| HTML links     | `<a href="url">title</a>` per record                                                |
| Markdown links | `- [title](url)` per record                                                         |

See [SPEC.md](docs/SPEC.md) for record separators and the complete escaping rules.

Each record normally occupies one line, because tab titles and URLs do not normally contain line breaks. If one does appear exceptionally:

- URL list: control characters in the URL are percent-encoded to keep records on separate lines.
- TSV / CSV: the field is quoted, so the record may span multiple lines.
- JSON: the characters are backslash-escaped.
- HTML / Markdown: a run of CR/LF characters in a title becomes one space.

### Record separators

Generated output uses LF (`\n`) to separate records. It does not use CRLF (`\r\n`) or CR (`\r`) as record separators. A non-empty generated output ends with an LF.

### Character escaping

Tab titles and URLs do not normally contain control characters such as
line feeds or tabs. The extension never deletes them; they are encoded or
escaped. The rules below only define the output if one appears.

| Format         | Escaping                                                                                                                                                           |
|----------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| URL list       | ASCII control characters in URLs are percent-encoded as `%HH` so they cannot break record boundaries.                                                              |
| TSV / CSV      | Fields containing the delimiter (tab or comma), `"`, CR, or LF are double-quoted; `"` is doubled. A quoted field with an embedded line break spans multiple lines. |
| JSON           | Standard JSON escaping; the array is indented by two spaces.                                                                                                       |
| HTML links     | `&`, `<`, `>` (and `"` in `href`) become character references. ASCII control characters in URLs are percent-encoded. CR/LF runs in titles become one space.        |
| Markdown links | Special characters become decimal references (`&#N;`); ASCII control characters in URLs are percent-encoded. See [SPEC.md](docs/SPEC.md).                          |

Numeric character references are used because some Markdown viewers that do not fully follow CommonMark may not handle backslash escapes correctly.

**Note:** The quoting convention used for TSV and CSV is intended for spreadsheet applications. Command-line tools such as `cut` and `awk` do not interpret quoted fields.

**Note:** Because `&` in URLs is written as `&#38;`, the Markdown source looks cluttered for most URLs with query strings. This method is to display the links correctly in viewers incompatible to CommonMark which doesn't support backslash-escaping.

## Settings and data storage

The Options page lets you set the toolbar button's collection scope and the text area height in compact popup mode. Popup settings are remembered automatically and stored locally using Chrome storage. Tab titles, URLs, processed records, and manually edited output are held temporarily in memory and are not saved to Chrome storage.

## Install

Install **Quick Copy URLs** from the [Chrome Web Store](https://chromewebstore.google.com/detail/hlljojkfkmgeclcbjdkejlcllopienbk).

## Permissions and privacy

The extension uses Manifest V3 and requests these permissions:

- `tabs`: Read tab titles and URLs.
- `storage`: Save settings.
- `clipboardWrite`: Write text to the clipboard.
- `offscreen`: Copy text through the offscreen document for automatic copies triggered by keyboard shortcuts or the toolbar button.

The extension requests no host permissions and never reads page contents.

For local installation, release workflow, and clipboard implementation details, see [development.md](docs/development.md).

## Project links

- Repository: https://github.com/snowy-tools/chrome-quick-copy-urls
- Support and bug reports: https://github.com/snowy-tools/chrome-quick-copy-urls/issues
- [Privacy policy](https://github.com/snowy-tools/chrome-quick-copy-urls/blob/master/store/privacy-policy.md)
