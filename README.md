# Quick Copy URLs

<a href="https://ko-fi.com/snowflake36u" target="_blank"><img src="docs/images/support_me_on_kofi_blue.png" height="44ex" alt="Buy Me a Coffee at ko-fi.com"></a>

<picture>
  <img src="docs/images/screenshot_default.png" style="border: 1px solid #d0d7de; width: 440px; max-width: 100%;">
</picture>

## About

Chrome extension to copy tab URLs fast and effortlessly.

Collect and copy URLs instantly from open tabs using a keyboard shortcut or the toolbar button. In the popup, adjust options, reorder the URLs, and copy them again for further fine-tuning.

The quick access to key features and a clean UI makes collecting tab information quick and low-stress.

## Features

- **Instant copy with minimal steps:** Keyboard shortcuts for each tab collection scope, plus an action button that copies using the configured settings.
- **Text editing before copying:** Remove unwanted entries or correct collected text directly in the popup before copying.
- **Popup controls and feedback:** Change which tabs to collect and the output format, sort mode, order reversion, retrying collection, and copy it manually. An animated text highlight makes each action's result easy to notice.
- **Collapsible popup:** Hide the detail options for a simpler, less cluttered view.
- **Flexible tab collection scope:** Choose the current tab, selected tabs, a tab group, the current window, or all tabs.
- **Multiple output formats:** URL list, TSV, CSV, JSON, Markdown, and HTML.
- **Optional URL filters:** Exclude blank, duplicate, and non-web URLs.
- **URL decoding:** Optionally decode percent-encoded characters in collected URLs.
- **Sorting:** Choose no sorting, alphabetic sorting, or natural sorting. Sorting uses the collected URL values after URL decoding is applied.
- **CSV/TSV escaping:** Quote and escape title and URL cells when needed so spreadsheet software receives valid rows.

## Usage

### Tab collection scopes

| Tab collection scope | Collected tabs |
| --- | --- |
| Current tab | The current tab only |
| Selected tabs | The tabs currently selected (highlighted) in the current window |
| Current tab group | All tabs in the tab group of the current window |
| Current window | All tabs in the current window |
| All tabs | All tabs in all windows |

Each tab collection scope has its own keyboard shortcut. Clicking the action button copies tabs from the default scope configured in the settings.

### Popup

- Choose which tabs to collect and the output format interactively.
- **Refresh / Copy**: re-collect URLs and copy it manually after changing settings.
- **Sort / Reverse order**: rearrange the collected URL list using no sorting, alphabetic sorting, or natural sorting; sorting uses URL values after optional decoding.
- **Edit collected text**: remove unnecessary entries or make corrections in the text area before copying. Text consistency checks are not performed. Editing locks collection and formatting controls until **Reset edits** restores the formatted text or a new collection starts.
- **Decode URLs (optional)**: convert percent-encoded characters in URLs for copy. Use the hint button for details.
- An animated text highlight makes each action's result easy to notice.
- Collapse the popup's detail options for a simpler, less cluttered view.

### URL filters

The popup lets you exclude:

- Blank URLs
- Duplicate URLs
- Non-web URLs such as `chrome://`, `about:`, `data:`, `file:`, and similar special URLs

The hint button beside **Exclude non-web URLs** describes the excluded URL types.

### Settings

- The popup remembers the last-used settings automatically.
- The action button uses selected tabs by default. Its tab collection scope can be changed to the current tab, current window, current tab group, all tabs, or the last-used scope.
- The text area height in the compact popup can be set from 1 to 20 lines; the default is 3 lines.

## Output formats

| Type | Explanation |
| --- | --- |
| `url` | one URL per line |
| `tsv` | `title\turl` per line |
| `csv` | `title,url` per line |
| `json` | `[ { "title": "...", "url": "..." }, ... ]` |
| `markdown-link` | `[title](url)` per line |
| `html-link` | `<a href="url">title</a>` per line |

## Project links

- Repository: https://github.com/snowy-tools/chrome-quick-copy-urls
- Privacy policy source: `store/privacy-policy.md`
- Support: https://github.com/snowy-tools/chrome-quick-copy-urls/issues

## Install

Install Quick Copy URLs from the [Chrome Web Store](https://chromewebstore.google.com/detail/hlljojkfkmgeclcbjdkejlcllopienbk).

## Install for local development

1. Clone the repository:

```bash
git clone https://github.com/snowy-tools/chrome-quick-copy-urls
```

2. Open `chrome://extensions/`.
3. Enable **Developer mode**.
4. Click **Load unpacked**.
5. Select the `chrome-quick-copy-urls` project directory.

## Release workflow

This repository separates normal development from release operations.

1. Push normal development commits to `master`.
2. When you are ready to start a release, run the `release-please` GitHub Actions workflow manually from the Actions tab.
3. `release-please` creates or updates a Release PR with the version bump, changelog, commit range, and package metadata for review.
4. Review the Release PR in GitHub. If anything looks wrong, fix the configuration or release metadata in a normal commit, push it, and rerun the `release-please` workflow.
5. When the Release PR looks correct, merge it into `master`.
6. The release is finalized by creating the GitHub Release. After that, the build workflow packages the Chrome extension and uploads the artifact to the release.

This avoids ad-hoc `chore: prepare release` / `chore: retry release` commits purely to test the release workflow.

## Notes

- The extension uses Manifest V3.
- It requests these permissions: `tabs`, `storage`, `clipboardWrite`, and `offscreen`.
- No host permissions are requested, and the extension uses Chrome's tabs API without reading page contents.
- Clipboard writes are handled through the offscreen document required by Manifest V3.
- Popup display mode, sort mode, reverse order, the action button's configured tab collection scope, the last-used tab collection scope and output format, URL decode/filter settings, and the compact text area height are stored locally in Chrome storage. Tab titles, URLs, manually edited text, and collection results are held temporarily in memory and are not persisted there.
- When you copy a collection, its generated text is written to the system clipboard.
- The popup and background script share the same collection logic, so the current text area and the last action state stay in sync.