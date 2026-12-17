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
- **Clear action feedback:** The popup displays a confirmation message with a brief highlight animation after an action.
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
- **Sort:** Choose `None`, `Alphabetic`, or `Natural` sorting.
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
2. **Trim:** Remove whitespace from the beginning and end of each URL.
3. **Filter URLs:** Remove blank URLs and/or selected special URLs when the corresponding filters are enabled.
4. **Normalize URLs:** Parse URLs and serialize them into standard forms.
5. **Decode URLs:** Decode supported percent-encoded sequences when enabled.
6. **Remove duplicates:** Remove records with duplicate URLs when enabled.
7. **Sort and reverse:** Apply the selected display order.
8. **Format:** Convert the remaining records to the selected output format.
9. **Copy:** Copy the result when the command performs an automatic copy. In the popup, use **Copy** to copy the displayed text, including manual edits.

The popup reuses the tab records from the most recent collection:

- Changing the collection scope starts a new collection and processes the records again.
- Changing another setting reprocesses the existing raw tab records without collecting the tabs again.
- Clicking **Refresh** collects the tabs again and repeats the processing flow with the current settings.

## URL processing options

### Filters

You can enable the following filters in the popup:

- **Blank URLs:** Remove URLs that are empty after surrounding whitespace is trimmed.
- **Special URLs:** Remove URLs that use selected schemes, including:
  - `chrome://`, `chrome-extension://`, `devtools://`, `edge://`, `about:`, `data:`, `file:`, `javascript:`, `mailto:`, `tel:`, `ftp:`, `ws:`, `wss:`, and `blob:`.
- **Duplicate URLs:** Keep only the first record for each URL. It ignores case in the scheme and host and in the hexadecimal digits of valid percent-encoded bytes. It preserves case in the path, query, fragment, and other components.

### URL normalization

Normalization gives parseable URLs a consistent string representation. The extension parses each URL with the browser's `URL` constructor and serializes the resulting URL. This helps duplicate detection and sorting use consistent input.

- For example, `https://example.com` becomes `https://example.com/`.
- The parser may canonicalize other components. It lowercases the scheme and host, removes default ports, resolves dot segments, converts internationalized hostnames to ASCII (Punycode), and percent-encodes characters that require encoding.
- The extension trims surrounding whitespace before parsing. The URL parser also removes ASCII tab, line feed, and carriage return characters from the input. Spaces and other characters may be serialized in percent-encoded form, depending on the URL component.
- If parsing fails, the extension keeps the trimmed input as text. For example, `not a url` remains unchanged. URL decoding is not applied to these values.
- Normalization changes the URL's string representation. It does not check whether the destination exists or can be accessed.

The URL parser follows the [WHATWG URL Standard](https://url.spec.whatwg.org/) through the browser's `URL` constructor. The URL decoding rules below use the unreserved-character definition in [RFC 3986](https://www.rfc-editor.org/rfc/rfc3986).

### URL decoding

When enabled, URL decoding converts selected percent-encoded UTF-8 sequences into readable characters. It is intended to improve readability, not to change URL structure. The extension decodes only characters that are unlikely to change the URL's meaning or interfere with the output format.

Decoding is applied to the normalized URL string as a whole, including its path, query, and fragment. It does not convert Punycode hostnames back to Unicode. It does not interpret `+` as a space, and it does not perform Unicode normalization such as NFC or NFKC.

**Supported characters**

- **Unreserved ASCII:** Letters (`A-Z`, `a-z`), digits (`0-9`), hyphen (`-`), period (`.`), underscore (`_`), and tilde (`~`). These are the unreserved characters defined by RFC 3986.
- **Non-ASCII characters:** Unicode code points outside general categories `C` (Other) and `Z` (Separator), and without the `Default_Ignorable_Code_Point` property. This excludes control, formatting, unassigned, private-use, and separator characters, among others.
- **RGI Emoji sequences:** The exclusions above do not apply to code points that are part of a complete RGI Emoji sequence. This allows required characters such as zero-width joiners, variation selectors, and emoji tag characters to be decoded when they form part of a recognized sequence. The sequence is checked against the complete URL text, including surrounding Unicode characters, rather than checking each code point in isolation. An isolated joiner or selector is still excluded.

Unicode character properties and RGI Emoji sequences are based on [Unicode 18.0 and Emoji 18.0 (UTS #51)](https://www.unicode.org/reports/tr51/tr51-31.html). A future change to the Unicode data version may change which characters qualify for decoding.

All other percent-encoded sequences remain encoded. This includes URL delimiters and characters that may interfere with plain-text or formatted output. A literal `+` is never treated as a space. This policy does not detect visually confusable Unicode characters, so it cannot prevent every deceptive-looking URL.

| Encoded seq.        | Character              | Reason it remains encoded                                |
|---------------------|------------------------|----------------------------------------------------------|
| `%20`               | Space                  | Can split or disrupt a URL in plain-text output          |
| `%23`, `%2F`, `%3F` | `#`, `/`, `?`          | URL delimiters                                           |
| `%26`, `%3D`        | `&`, `=`               | Common query delimiters                                  |
| `%25`               | `%`                    | Prevents double decoding, such as `%2520` becoming `%20` |
| `%22`, `%3C`        | `"`, `<`               | Can interfere with link or markup syntax                 |
| `%0A`               | Line feed              | Can break output lines                                   |
| `%E3%80%80`         | Ideographic space      | Can split or disrupt a URL in plain-text output          |
| `%E2%80%AE`         | Right-to-left override | Can visually disguise a URL                              |

**Invalid input**

- Only complete, valid UTF-8 sequences are decoded. Invalid or incomplete UTF-8 bytes remain in their original percent-encoded form. Valid sequences before or after them are still decoded. For example, `%E3%81%82%FF` becomes `あ%FF`.
- A percent sign (`%`) must be followed immediately by two ASCII hexadecimal digits to form a percent-encoded byte. If it is not, the extension copies the `%` and the next two characters unchanged, then resumes decoding after those characters. If fewer than two characters remain, it copies the remainder unchanged. For example, `%2%35` remains `%2%35`. This prevents the decoder from interpreting an overlapping sequence that was not available at the point where scanning reached it.
- URLs that cannot be parsed during normalization are kept as trimmed text and are not decoded.

### Duplicate comparison

For parseable URLs, duplicate detection compares the normalized URL after optional decoding. Scheme and host are compared without regard to case. The hexadecimal digits in valid percent-encoded byte sequences are also compared without regard to case, because `%2f` and `%2F` represent the same byte. Other components remain case-sensitive.

For values that could not be parsed as URLs, duplicate detection uses exact string matching after trimming. The extension does not try to infer URL components from an unparseable string.

Unicode normalization is not applied before comparison. Visually identical strings with different Unicode code-point sequences may therefore be treated as different URLs.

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
| `markdown-link` | `- [title](url)` per line                             |

### Record separators

Generated output uses LF (`\n`) to separate records. It does not use CRLF (`\r\n`) or CR (`\r`) as record separators. A non-empty generated output ends with an LF.

### Character escaping

Each output format applies its own serialization and escaping rules after URL processing. These rules protect the output syntax; they are separate from URL normalization and URL decoding.

For URL fields, any remaining ASCII control characters (U+0000–U+001F and U+007F) are percent-encoded as `%HH` before formatting. This mainly affects text retained when URL parsing fails. It basically keeps URL values on one output line and prevents control characters from breaking link syntax. This formatting step does not change the stored tab record or run URL decoding again.

- **Plain URL list:** Outputs one URL per line without titles. It does not apply additional format-specific escaping beyond the URL-field control-character handling described above.
- **TSV:** A field containing a double quote (`"`), tab (`\t`), carriage return (`\r`), or line feed (`\n`) is wrapped in double quotes. Each double quote inside the field is doubled (`""`).
- **CSV:** A field containing a comma (`,`), double quote (`"`), carriage return (`\r`), or line feed (`\n`) is wrapped in double quotes. Each double quote inside the field is doubled (`""`).

**Note:** The quoting convention used for TSV and CSV is intended for spreadsheet applications. Command-line tools such as `cut` and `awk` do not interpret quoted fields.

- **JSON:** Control characters (U+0000–U+001F), double quotes (`"`), and backslashes (`\`) are escaped using JSON escape sequences.
- **HTML links:** In the double-quoted `href` attribute, `&`, `<`, `>`, and `"` are escaped as HTML character references, such as `&amp;`. In the link text, `&`, `<`, and `>` are escaped. Consecutive CR and LF characters in titles are replaced with a single space.
- **Markdown links:** Special characters are written as decimal numeric character references (`&#N;`). CommonMark-compatible parsers resolve these references in link text and link destinations. The generated source is not intended to be human-readable.
  - In link text (the tab title), `\`, `` ` ``, `*`, `_`, `[`, `]`, `<`, `>`, `~`, and `&` are always converted.
  - In link destinations (the URLs), `(`, `)`, `\`, `<`, `>`, `&`, and spaces are always converted.
  - Consecutive CR and LF characters in titles are replaced with a single space.

The Markdown output follows [CommonMark 0.31.2](https://spec.commonmark.org/0.31.2/) link syntax. In particular, link destinations cannot contain literal spaces, ASCII control characters, or line endings. Numeric character references are used for the listed special characters so the source remains valid while the parser reconstructs the intended characters.

## Settings and data storage

The extension remembers the popup's last-used settings automatically.

You can configure the following options on the Options page:

- The collection scope used by the toolbar button, including `Same as last-used scope`.
- The text area height in compact popup mode, in lines.

The extension also remembers:

- Popup display mode.
- The last-used collection scope, which the toolbar button uses when `Same as last-used scope` is selected.
- Output format and URL filter options.
- URL decoding, sorting, and reverse order.

Settings are stored locally using Chrome storage. Tab titles, URLs, processed tab records, and manually edited output are kept temporarily in memory and are not saved to Chrome storage.

## Clipboard behavior

- A keyboard shortcut or toolbar command collects tab titles and URLs and automatically copies the result in the configured format. It uses the offscreen document required by Manifest V3.
- The popup's **Copy** button copies the text currently shown in the text area, including manual edits. It uses `navigator.clipboard.writeText(text)` directly and does not use the offscreen document.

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

- `tabs`: Read tab titles and URLs.
- `storage`: Save settings.
- `clipboardWrite`: Write text to the clipboard.
- `offscreen`: Copy text through the offscreen document for automatic copies triggered by keyboard shortcuts or the toolbar button.

The extension requests no host permissions and never reads page contents.

## Release workflow

Normal development and release operations are handled separately.

1. Push development commits to `master` as usual.
2. When you are ready to prepare a release, run the `release-please` workflow manually from the GitHub Actions tab.
3. `release-please` creates or updates a Release PR with the version update, changelog, commit range, and package metadata.
4. Review the Release PR. To correct anything, update the configuration or release metadata in a normal commit, push it, and run the workflow again.
5. Merge the Release PR when it is ready.
6. The GitHub Release is then created automatically. The build workflow packages the extension and uploads the artifact to the release.

This workflow avoids temporary commits such as `chore: prepare release` or `chore: retry release` that are used only to test the release process.

## Project links

- Repository: https://github.com/snowy-tools/chrome-quick-copy-urls
- Support and bug reports: https://github.com/snowy-tools/chrome-quick-copy-urls/issues
- [Privacy policy](https://github.com/snowy-tools/chrome-quick-copy-urls/blob/master/store/privacy-policy.md)
