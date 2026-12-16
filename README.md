# Quick Copy URLs

<a href="https://ko-fi.com/snowflake36u" target="_blank"><img src="docs/images/support_me_on_kofi_blue.png" height="44ex" alt="Support me on Ko-fi"></a>

<picture>
  <img src="docs/images/screenshot_default.png" style="border: 1px solid #d0d7de; width: 440px; max-width: 100%;">
</picture>

## About

Quick Copy URLs is a Chrome extension that collects URLs and titles from open tabs and copies it to the clipboard.

Use a keyboard shortcut or the toolbar button to collect tab URLs and titles. You can also review, format, and edit the output in the popup before copying it.

## Features

- **Quick collection and copying:** Collect and copy tab information immediately with a keyboard shortcut or the toolbar button.
- **Flexible collection scopes:** Choose which tabs to collect, such as the current tab, selected tabs, a tab group, or all open tabs.
- **Live output preview:** Change the collection scope, output format, and other options in the popup. The displayed text updates immediately.
- **Multiple output formats:** Create a plain URL list, TSV, CSV, JSON, Markdown links, or HTML links.
- **Optional URL processing:** Filter duplicate, blank, or special URLs; decode percent-encoded characters; and sort or reverse the results.
- **Editable output:** Correct details or remove entries directly in the popup before copying.
- **Clear action feedback:** The popup displays a confirmation message with a brief highlight animation after an action.
- **Compact view:** Collapse the popup's settings to reduce clutter, helping minimal operation.

## Usage

### Quick copy

Use a keyboard shortcut or the toolbar button to collect and copy tab records with your configured settings. Then the output result and further settings are shown on popup.

- **Keyboard shortcut:** You can bind a shortcut to each tab collection scope on Chrome's extension shortcuts page.
- **Toolbar button:** The button uses the scope chosen on the Settings page.

### Tab collection scopes

Choose which tabs to collect:

| Scope             | Tabs collected                                    |
|-------------------|---------------------------------------------------|
| Current tab       | The current tab only                              |
| Selected tabs     | Tabs selected (highlighted) in the current window |
| Current tab group | All tabs in the current tab group                 |
| Current window    | All tabs in the current window                    |
| All tabs          | All tabs in all windows                           |

### Popup

The popup lets you adjust collection and output settings and preview the result before copying it.

- **Collection scope and output format:** Choose the tabs to collect and the format to use. The output text updates immediately.
- **Sort:** Choose `None`, `Alphabetic`, or `Natural` sorting.
- **Reverse order:** Reverse the current tab-record order or sorted result.
- **Decode URLs:** Convert supported percent-encoded sequences into readable characters.
- **Text area:** View and edit the formatted output. You can remove entries or correct details before copying.
- **Refresh:** Collect tab information again using the current settings.
- **Copy:** Copy the text currently displayed in the text area to the clipboard.

When you edit the text area manually, the setting controls are temporarily locked. This is because manual edits cannot be reliably converted back into the original URL and title records. To unlock the controls, reset your edits or run a new URL copy command. Either action discards the manual edits.

Changing popup settings updates the displayed text but does not automatically copy it, unlike when running a new copy command. Click **Copy** when you are ready to write the result to the clipboard. This prevents repeated clipboard updates while you adjust settings.

### Collection and processing flow

When you run a new command with a keyboard shortcut or the toolbar button, the extension collects tab titles and URLs, processes the records, and copies the result. The popup's **Refresh** button collects the tabs again and updates the output.

The processing steps are:

1. **Collect:** Read the title and URL of each tab in the selected scope.
2. **Trim:** Remove whitespace from the beginning and end of each URL.
3. **Filter blank and special URLs:** Remove records that match the enabled filters.
4. **Normalize and decode:** Standardize parseable URLs and, when enabled, decode supported percent-encoded sequences.
5. **Remove duplicates:** Remove records with duplicate URLs when duplicate filtering is enabled.
6. **Sort and reverse:** Apply the selected display order.
7. **Format:** Convert the remaining records to the selected output format.
8. **Copy:** Copy the result to the clipboard when the command performs an automatic copy. In the popup, use **Copy** to copy the displayed text, including any manual edits.

The popup reuses the tab records collected in the most recent collection:

- Changing the collection scope starts a new collection and repeats the full processing flow.
- Changing another setting reprocesses the existing raw tab records without collecting the tabs again.
- Clicking **Refresh** collects the tabs again and repeats the processing flow with the current settings.

## URL processing options

### Filters

You can enable the following filters in the popup:

- **Blank URLs:** Removes URLs that are empty after surrounding whitespace is trimmed.
- **Special URLs:** Removes URLs that use selected schemes, including:
  - `chrome://`, `chrome-extension://`, `devtools://`, `edge://`, `about:`, `data:`, `file:`, `javascript:`, `mailto:`, `tel:`, `ftp:`, `ws:`, `wss:`, and `blob:`.
- **Duplicate URLs:** Keeps only the first record for each unique URL. The comparison ignores case in the URL scheme and host, but preserves case in the path and other components.

### URL normalization

Normalization gives parseable URLs a consistent string representation based on the browser's URL rules, so that duplicate detection and sorting work more reliably.

- For example, `https://example.com` becomes `https://example.com/`.
- Normalization changes the URL's string representation only. It does not check whether the destination exists or can be accessed.
- Values that cannot be parsed as URLs are kept as text. For example, `not a url` remains unchanged.

### URL decoding

When URL decoding is enabled, supported percent-encoded sequences are converted into readable characters. Characters that could change the meaning of a URL, break a link, or disguise its appearance remain encoded.

Examples of decoded sequences:

| Encoded     | Decoded |
|-------------|---------|
| `%20`       | Space   |
| `%2D`       | `-`     |
| `%E3%81%82` | `あ`    |

***Note***: `%20` is decoded into a space ` `, so be careful to handle the output URLs with other software

The following characters remain encoded:

| Encoded | Character | Reason                                                  |
|---------|-----------|---------------------------------------------------------|
| `%23`   | `#`       | Start of a fragment                                     |
| `%24`   | `$`       | Reserved for URL syntax                                 |
| `%26`   | `&`       | Delimiter of query parameters                           |
| `%2B`   | `+`       | Handled as special character sometimes                  |
| `%2C`   | `,`       | Reserved for URL syntax                                 |
| `%2F`   | `/`       | Delimiter of path                                       |
| `%3A`   | `:`       | Delimiter of scheme or port                             |
| `%3B`   | `;`       | Reserved for URL syntax                                 |
| `%3D`   | `=`       | Separator of query parameter's key/value                |
| `%3F`   | `?`       | Start of query                                          |
| `%40`   | `@`       | Delimiter of user information and host                  |
| `%25`   | `%`       | To avoid unintended double escape like `%2520` -> `%20` |
| `%5C`   | `\`       |                                                         |

Plus, control characters such as `%09` (`\t`), `%0A` (`\n`), and `%0D` (`\r`) also remain encoded, to prevent output text from being broken.

Invalid percent-encoded sequences and URLs that cannot be parsed are left unchanged.

### Sorting and reverse order

Choose one of the following sort modes:

- **None:** Keep the order in which the tabs were collected.
- **Alphabetic:** Sort URL strings alphabetically.
- **Natural:** Sort numbers within URL strings by numeric value. For example, `page2` comes before `page10`.

The **Reverse order** option reverses the result after sorting. When sort mode is `None`, it reverses the original collection order.

## Output formats

| Format          | Output                                                |
|-----------------|-------------------------------------------------------|
| `url`           | One URL per line                                      |
| `tsv`           | `title\turl` per line                                 |
| `csv`           | `title,url` per line                                  |
| `json`          | A JSON array of objects with `title` and `url` fields |
| `html-link`     | `<a href="url">title</a>` per line                    |
| `markdown-link` | `- [title](url)` per line                               |

### Line separators

Generated output uses LF (`\n`) line feeds, not CRLF (`\r\n`) or CR (`\r`) for separating lines. This applies consistently across output formats, including JSON separators and the trailing newline in populated outputs.

### Character escaping

The extension escapes or encodes characters that could break the structure of the selected output format.

- **Plain URL list:** Writes one URL per line without titles, replacing consecutive line breaks (`\n`, `\r`) with a space.
- **TSV:** Fields containing `"`, `\t`, `\r`, `\n` are wrapped in double quotes. The character `"` inside a field is doubled as `""`. This format is intended for pasting into spreadsheet applications. Note that tools such as `cut` and `awk` do not interpret the quotes.
- **CSV:** Fields containing any of `,`, `"`, `\r`, `\n` are wrapped in double quotes. The character `"` inside a field is doubled as `""`.
- **JSON:** Control characters (U+0000 - U+001F), `"` and `\` are escaped using JSON escape sequences.
- **HTML links:** In double-quoted URL attributes, `&`, `<`, `>`, `"` are escaped, like `&` -> `&amp;`. In titles, `&`, `<`, `>` are escaped. Consecutive line breaks (`\n`, `\r`) are replaced with a space.
- **Markdown links:**
  - In link titles, consecutive line breaks are replaced with a space, and `\`, `` ` ``, `*`, `_`, `[`, `]`, `<`, `>`, `~`, `&` are backslash-escaped.
  - In URLs, ` ` (space), `\`, `(`, `)`, `<`, `>`, `|` are percent-encoded to prevent link syntax form being broken. `&` is written as `&amp;` only when it would otherwise be read as a character reference, such as `&copy;`, `&#169;`, or `&#xA9;`.

### Formula injection protection

Spreadsheet applications may treat a CSV or TSV field as a formula, even when the field is quoted. Page titles are controlled by websites, so they should not be trusted.

When **Neutralize formulas** is enabled (the default), a single quote (`'`) is added to the beginning of any CSV or TSV field that starts with `=`, `+`, `-`, `@`, a tab, or a carriage return. This is done before the quoting described above.

This option changes the copied data. Disable it if you need the original values, for example when passing the output to another program.

## Settings and data storage

The extension remembers the popup's last-used settings automatically.

You can configure the following options on the option page:

- The tab collection scope for toolbar button, including `Same as last-used scope`.
- Text area height in compact popup mode (in number of lines).

It also remembers the following settings:

- Popup display mode.
- The last-used collection scope, which the toolbar button uses when `Same as last-used scope` is selected.
- Output format and URL filter options.
- URL decoding, sorting, and reverse order.

Settings are stored locally using Chrome storage. Tab titles, URLs, processed tab records, and manually edited output are kept temporarily in memory and are not saved to Chrome storage.

## Clipboard behavior

- A keyboard shortcut or toolbar command collects tab titles and URLs and automatically copies the result in the configured format.
  - It uses the offscreen document required by Manifest V3.
- In the popup, **Copy** button copies the text currently shown in the text area, including manual edits.
  - It writes to the clipboard directly with `navigator.clipboard.writeText(text)` and does not use the offscreen document.

## Install

Install **Quick Copy URLs** from the [Chrome Web Store](https://chromewebstore.google.com/detail/hlljojkfkmgeclcbjdkejlcllopienbk).

### Install for local development

1. Clone the repository:

   ```bash
   git clone https://github.com/snowy-tools/chrome-quick-copy-urls
   ```
2. Open `chrome://extensions/` in Chrome.
3. Enable **Developer mode**.
4. Click **Load unpacked**.
5. Select the `chrome-quick-copy-urls` project directory.

## Permissions and privacy

The extension uses Manifest V3 and requests these permissions:

- `tabs`: read tab titles and URLs
- `storage`: save settings
- `clipboardWrite`: write text to the clipboard
- `offscreen`: copy text through the offscreen document for automatic copies triggered by keyboard shortcuts or the toolbar button

It requests no host permissions and never reads page contents.

## Release workflow

Normal development and release operations are handled separately.

1. Push development commits to `master` as usual.
2. When you are ready to prepare a release, run the `release-please` workflow manually from the GitHub Actions tab.
3. `release-please` creates or updates a Release PR with the version update, changelog, commit range, and package metadata.
4. Review the Release PR. If anything needs correction, update the configuration or release metadata in a normal commit, push it, and run the workflow again.
5. Merge the Release PR when it is ready.
6. The GitHub Release is then created automatically. The build workflow packages the extension and uploads the artifact to the release.

This workflow avoids creating temporary commits such as `chore: prepare release` or `chore: retry release` just to test the release process.

## Project links

- Repository: https://github.com/snowy-tools/chrome-quick-copy-urls
- Support and bug reports: https://github.com/snowy-tools/chrome-quick-copy-urls/issues
- [Privacy policy](https://github.com/snowy-tools/chrome-quick-copy-urls/blob/master/store/privacy-policy.md)
