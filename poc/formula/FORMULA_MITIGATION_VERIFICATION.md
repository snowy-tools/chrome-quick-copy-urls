# Formula mitigation verification

## Purpose

Determine the leading characters, eligible fields, and paste behavior for formula mitigation in spreadsheet applications.

## Preparation

1. Open `verify-formula-mitigation.html` in Chrome.
2. Prepare three new, empty worksheets: Excel, Google Spreadsheet, and LibreOffice Calc.
3. Use separate tabs or files so each paste remains identifiable.

## Cases

The worksheet generates title and URL cells beginning with `=`, `+`, `-`, `@`, tab, or carriage return, plus a normal control case.

The proposed mitigation prefixes a leading single quote to both title and URL fields.

## Procedure

1. Select the application, format, mitigation, and application version.
2. For TSV, click **Copy current sample** and paste the sample into a new sheet.
3. For CSV, click **Download current sample** and import the file instead of pasting it directly.
   - Excel: use Data > Get Data > From Text/CSV, select UTF-8, and inspect the delimiter preview.
   - Google Spreadsheet: use File > Import > Upload.
   - LibreOffice Calc: open the CSV file and use the Text Import dialog.
4. Select only the two visible title/URL columns and copy them.
5. Click **Read visible result from clipboard**.
   - The worksheet reads the spreadsheet result directly and verifies that it contains seven rows and fourteen fields.
   - If clipboard read is unavailable or blocked, paste the copied columns into **Paste visible spreadsheet result** instead.
6. Review the automatically generated judgments. If needed, use only the per-row **Override** dropdown.
7. Switch the format and mitigation selections and repeat.

The paste area has exactly seven rows and two columns, so it replaces 28 text/formula-bar inputs with one paste operation per format and mitigation combination.

When copied spreadsheet cells contain tabs or line breaks, the worksheet parser keeps text inside double quotes in the same cell. Escaped double quotes are decoded, tab and CR/LF characters are retained or normalized to a line break, and quoted tab/newline text does not create a new row or column.

Each saved application, format, mitigation, and version combination is accumulated in browser local storage. **Generate Markdown (all saved combinations)** and **Generate JSON (all saved combinations)** output every combination at once.

Judgments are inferred from each visible value:

- `literal-text`: the visible value matches the source.
- `formula-evaluated`: a formula-like source is visibly transformed or evaluated.
- `apostrophe-hidden`: mitigation is on and the visible value matches the source without the leading apostrophe.
- `apostrophe-visible`: mitigation is on and the leading apostrophe remains visible.
- `blank-or-error`: the visible value is blank.
- `other`: use the Override dropdown for a result that does not match the automatic judgment.

The worksheet stores each paste and override in browser local storage. **Generate Markdown** or **Generate JSON** exports every saved combination. **Copy result** copies the output and **Download result** downloads it as a text file.

## Decision record

After testing, record the final decision here:

- Leading characters:
- Eligible fields:
- Paste behavior:
- TSV and CSV implementation:
