import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import http from 'node:http';
import { formatUrlList, normalizeLineBreak, replaceLineBreaks } from '../src/shared/formatter.js';

const formats = [
	'url',
	'csv',
	'tsv',
	'json',
	'markdown-link',
	'markdown-list',
	'markdown-table',
	'html-link',
	'html-list',
];
const lineBreaks = ['LF', 'CRLF', 'CR'];
const methods = ['quick', 'popup'];
const methodLabels = {
	quick: 'Quick copy (toolbar button or shortcut)',
	popup: 'Popup copy (Copy button inside the popup)',
};

const args = process.argv.slice(2);
const isHelpMode = args.includes('--help') || args.includes('-h');
const isCheckMode = args.includes('--check');
const isApiProbeMode = args.includes('--api-probe');
const isListMode = args.includes('--list') || (!isCheckMode && !isApiProbeMode);
const reportIndex = args.indexOf('--report');
const reportPath = reportIndex >= 0 ? args[reportIndex + 1] : null;
const methodIndex = args.indexOf('--method');
const methodFilter = methodIndex >= 0 ? args[methodIndex + 1] : 'both';
const formatIndex = args.indexOf('--format');
const formatFilter = formatIndex >= 0 ? args[formatIndex + 1] : null;
const lineBreakIndex = args.indexOf('--line-break');
const lineBreakFilter = lineBreakIndex >= 0 ? args[lineBreakIndex + 1] : null;
const ansiEnabled = process.env.NO_COLOR === undefined
	&& !args.includes('--no-color')
	&& (Boolean(process.stdout.isTTY) || process.env.FORCE_COLOR === '1');

const ansi = {
	reset: '\x1b[0m',
	bold: '\x1b[1m',
	dim: '\x1b[2m',
	cyan: '\x1b[36m',
	yellow: '\x1b[33m',
	green: '\x1b[32m',
	red: '\x1b[31m',
	brightRed: '\x1b[91m',
	gray: '\x1b[90m',
	magenta: '\x1b[35m',
};

function colorize(text, color) {
	return ansiEnabled ? `${color}${text}${ansi.reset}` : text;
}

function heading(text) {
	return colorize(text, ansi.bold + ansi.cyan);
}

function label(text) {
	return colorize(text, ansi.cyan);
}

function setting(text) {
	return colorize(text, ansi.bold + ansi.yellow);
}

function expectedText(text) {
	return text;
}

function actualText(text) {
	return colorize(text, ansi.brightRed);
}

function pass(text) {
	return colorize(text, ansi.bold + ansi.green);
}

function fail(text) {
	return colorize(text, ansi.bold + ansi.red);
}

function printSettingLine(labelText, value) {
	console.log(`${label(labelText + ':')} ${setting(value)}`);
}

const fixtureHost = '127.0.0.1';
const fixturePort = 41739;
const fixtureUrl = `http://${fixtureHost}:${fixturePort}/clipboard-tab.html`;
const clipboardApiProbeUrl = `${fixtureUrl}?fixture=clipboard-api`;
const clipboardApiProbeCases = [
	{ lineBreak: 'LF', expected: 'A\nB' },
	{ lineBreak: 'CRLF', expected: 'A\r\nB' },
	{ lineBreak: 'CR', expected: 'A\rB' },
];

const tabs = [
	{
		title: 'Alpha, "Beta"',
		url: `${fixtureUrl}?fixture=alpha`,
	},
	{
		title: 'Line break',
		url: `${fixtureUrl}?fixture=line-break`,
	},
];

function openFixtureTabs() {
	if (process.platform !== 'win32')
		throw new Error('This verification script supports Windows only.');

	for (const tab of tabs) {
		openUrl(tab.url);
	}
}

function openUrl(url) {
	const result = spawnSync('cmd.exe', ['/d', '/c', 'start', '', url], {
		windowsHide: true,
	});
	if (result.status !== 0)
		throw new Error(result.stderr?.trim() || 'Failed to open the verification tab.');
}

function createFixtureServer() {
	return new Promise((resolve, reject) => {
		const fixtureHtml = readFileSync(
			new URL('./fixtures/clipboard-tab.html', import.meta.url),
			'utf8',
		);

		const server = http.createServer((request, response) => {
			const pathname = new URL(request.url ?? '/', fixtureUrl).pathname;
			if (pathname !== '/clipboard-tab.html') {
				response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
				response.end('Not found');
				return;
			}

			response.writeHead(200, {
				'Cache-Control': 'no-store',
				'Content-Type': 'text/html; charset=utf-8',
			});
			response.end(fixtureHtml);
		});

		server.once('error', reject);
		server.listen(fixturePort, fixtureHost, () => resolve(server));
	});
}

function getMatrix() {
	return formats
		.filter(format => !formatFilter || format === formatFilter)
		.flatMap(format => lineBreaks
			.filter(lineBreak => !lineBreakFilter || normalizeLineBreak(lineBreak) === normalizeLineBreak(lineBreakFilter))
			.flatMap(lineBreak => {
				const generated = formatUrlList(tabs, format);
				return {
					format,
					lineBreak,
					expected: replaceLineBreaks(generated, lineBreak),
				};
			}));
}

function escapeForDisplay(value) {
	return JSON.stringify(value);
}

function describeFormat(format) {
	const labels = {
		url: 'URL',
		csv: 'CSV',
		tsv: 'TSV',
		json: 'JSON',
		'markdown-link': 'Markdown link',
		'markdown-list': 'Markdown list',
		'markdown-table': 'Markdown table',
		'html-link': 'HTML link',
		'html-list': 'HTML list',
	};
	return labels[format] ?? format;
}

function readWindowsClipboard() {
	if (process.platform !== 'win32') {
		throw new Error('The interactive clipboard check is supported only on Windows.');
	}

	const powershell = `
		$source = 'using System; using System.Runtime.InteropServices; public static class ClipboardRawReader { [DllImport("user32.dll", SetLastError=true)] public static extern bool OpenClipboard(IntPtr owner); [DllImport("user32.dll", SetLastError=true)] public static extern bool CloseClipboard(); [DllImport("user32.dll", SetLastError=true)] public static extern IntPtr GetClipboardData(uint format); [DllImport("kernel32.dll", SetLastError=true)] public static extern IntPtr GlobalLock(IntPtr memory); [DllImport("kernel32.dll", SetLastError=true)] public static extern bool GlobalUnlock(IntPtr memory); }'
		Add-Type -TypeDefinition $source
		if (-not [ClipboardRawReader]::OpenClipboard([IntPtr]::Zero)) { throw 'Failed to open the Windows clipboard.' }
		try {
			$handle = [ClipboardRawReader]::GetClipboardData(13)
			if ($handle -eq [IntPtr]::Zero) { throw 'The clipboard has no CF_UNICODETEXT data.' }
			$pointer = [ClipboardRawReader]::GlobalLock($handle)
			if ($pointer -eq [IntPtr]::Zero) { throw 'Failed to lock CF_UNICODETEXT data.' }
			try {
				$text = [Runtime.InteropServices.Marshal]::PtrToStringUni($pointer)
				[Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($text))
			} finally {
				[void][ClipboardRawReader]::GlobalUnlock($handle)
			}
		} finally {
			[void][ClipboardRawReader]::CloseClipboard()
		}
	`;
	const result = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', powershell], {
		encoding: 'utf8',
		windowsHide: true,
	});

	if (result.status !== 0)
		throw new Error(result.stderr.trim() || 'Failed to read the Windows clipboard.');

	const base64 = result.stdout.trim();
	return Buffer.from(base64, 'base64').toString('utf8');
}

function selfCheck() {
	const popupSource = readFileSync(new URL('../src/popup/popup.js', import.meta.url), 'utf8');
	const backgroundSource = readFileSync(new URL('../src/background/service-worker.js', import.meta.url), 'utf8');
	const offscreenSource = readFileSync(new URL('../src/offscreen/offscreen.js', import.meta.url), 'utf8');
	const checks = [
		['Popup route uses Service Worker copy', popupSource.includes('type: "copy-text"')],
		['Popup route does not call clipboard directly', !popupSource.includes('navigator.clipboard.writeText')],
		['Service Worker routes copy-text', backgroundSource.includes('message?.type === "copy-text"')],
		['Offscreen route uses Clipboard API', offscreenSource.includes('navigator.clipboard.writeText')],
		['Offscreen route retains execCommand fallback', offscreenSource.includes('document.execCommand("copy")')],
	];

	return checks.map(([name, passed]) => ({ name, passed }));
}

function printMatrix(matrix) {
	console.log(heading('Clipboard verification matrix'));
	console.log('');
	console.log(colorize('The expected text below is generated from the two fixed fixture tabs.', ansi.dim));
	console.log(colorize('LF, CRLF, and CR are shown as JSON escape sequences.', ansi.dim));
	console.log('');

	for (const item of matrix) {
		printSettingLine('Format', `${describeFormat(item.format)} (${item.format})`);
		printSettingLine('Line break setting', item.lineBreak);
		console.log(`${label('Expected clipboard text:')} ${expectedText(escapeForDisplay(item.expected))}`);
		console.log('');
	}
}

async function runInteractiveCheck() {
	const matrix = getMatrix();
	const selectedMethods = methodFilter === 'both'
		? methods
		: methods.filter(method => method === methodFilter);

	if (!selectedMethods.length)
		throw new Error(`Unknown --method value: ${methodFilter}`);
	if (!matrix.length)
		throw new Error('No matrix entries match the supplied format and line-break filters.');

	const fixtureServer = await createFixtureServer();

	console.log(heading('Clipboard copy-path verification'));
	console.log('');
	console.log(label('What to verify:'));
	console.log(`${label('- Quick copy:')} the automatic copy used by the toolbar button or a shortcut.`);
	console.log(`${label('- Popup copy:')} the Copy button displayed inside the extension popup.`);
	console.log('');
	console.log(label('Before starting:'));
	console.log('1. Keep the two fixture tabs open in the current Chrome window.');
	console.log(`2. In the popup, set ${setting('Scope')} to ${setting('Current window')}.`);
	console.log(`3. On the Options page, set ${setting('Tab collection scope for toolbar button')} to ${setting('Current window')}.`);
	console.log(`4. Disable ${setting('Filters')} and ${setting('Decode URLs')}; set ${setting('URL sort mode')} to ${setting('None')}.`);
	console.log('');
	console.log(label('Verification granularity:'));
	console.log('- Format and Line break define one setup block.');
	console.log('- Quick copy and Popup copy are checked within that setup block.');
	console.log('- Change Format and Line break once per block, then perform the requested copy routes.');
	console.log('');

	openFixtureTabs();

	printSettingLine('Selected routes', selectedMethods.map(method => methodLabels[method]).join(' and '));
	printSettingLine('Setup block count', String(matrix.length));
	printSettingLine('Clipboard check count', String(matrix.length * selectedMethods.length));
	console.log('');

	const rl = readline.createInterface({ input, output });
	const results = [];

	try {
		let caseNumber = 0;
		for (const item of matrix) {
			caseNumber++;
			console.log(heading(`=== Setup block ${caseNumber}: ${describeFormat(item.format)} / ${item.lineBreak} ===`));
			console.log('');
			console.log(`${label('Set Format to:')} ${setting(`${describeFormat(item.format)} (${item.format})`)}`);
			printSettingLine('Set Line break to', item.lineBreak);
			console.log('');

			for (const method of selectedMethods) {
				console.log(`${label('Copy route:')} ${setting(methodLabels[method])}`);
				console.log('');
				if (method === 'quick') {
					console.log(`${label('Action:')} ${setting('trigger Quick copy from the toolbar button or a shortcut')}.`);
				} else {
					console.log(`${label('Action:')} ${setting('open the popup and click Copy')}.`);
				}
				console.log(`${label('Expected clipboard text:')} ${expectedText(escapeForDisplay(item.expected))}`);
				await rl.question(colorize('After copying in Chrome, press Enter: ', ansi.magenta));

				let actual;
				try {
					actual = readWindowsClipboard();
				} catch (error) {
					console.error(error instanceof Error ? error.message : String(error));
					actual = null;
				}

				const passed = actual !== null && actual === item.expected;
				results.push({
					method,
					format: item.format,
					lineBreak: item.lineBreak,
					passed,
					expected: item.expected,
					actual,
				});
				console.log(passed ? `${label('Result:')} ${pass('PASS')}` : `${label('Result:')} ${fail('FAIL')}`);
				if (!passed) {
					console.log(`${label('Actual clipboard text:')} ${actualText(escapeForDisplay(actual))}`);
				}
				console.log('');
			}
		}
	} finally {
		rl.close();
		fixtureServer?.close();
	}

	const passedCount = results.filter(result => result.passed).length;
	console.log(heading('=== Verification summary ==='));
	printSettingLine('Passed', String(passedCount));
	printSettingLine('Failed', String(results.length - passedCount));
	printSettingLine('Total', String(results.length));

	if (reportPath) {
		writeFileSync(reportPath, `${JSON.stringify({
			checkedAt: new Date().toISOString(),
			selfChecks: selfCheck(),
			results,
		}, null, 2)}\n`, 'utf8');
		console.log(`${label('JSON result report written to:')} ${setting(reportPath)}`);
	}

	const failedCount = results.length - passedCount;
	process.exitCode = failedCount > 0 ? 1 : 0;
}

async function runClipboardApiProbe() {
	if (process.platform !== 'win32')
		throw new Error('The interactive clipboard check is supported only on Windows.');

	const fixtureServer = await createFixtureServer();
	const rl = readline.createInterface({ input, output });
	const results = [];

	try {
		openUrl(clipboardApiProbeUrl);

		console.log(heading('Direct Clipboard API probe'));
		console.log('');
		console.log('This checks Chrome clipboard writes without using the extension.');
		console.log('For each test, click the matching button in the opened fixture tab.');
		console.log('Wait for its success message, then press Alt+Tab to return here.');
		console.log('Press Enter only after the page confirms the write succeeded.');
		console.log('The script compares the raw Windows CF_UNICODETEXT data.');
		console.log('');

		for (const item of clipboardApiProbeCases) {
			printSettingLine('Test line break', item.lineBreak);
			console.log(`${label('Expected clipboard text:')} ${escapeForDisplay(item.expected)}`);
			console.log(`${label('Click this page button:')} ${setting(`Write ${item.lineBreak} (${escapeForDisplay(item.expected)})`)}`);
			await rl.question(colorize('After the page reports success, Alt+Tab here and press Enter: ', ansi.magenta));

			let actual;
			try {
				actual = readWindowsClipboard();
			} catch (error) {
				console.error(error instanceof Error ? error.message : String(error));
				actual = null;
			}

			const passed = actual !== null && actual === item.expected;
			results.push({ ...item, actual, passed });
			console.log(passed ? `${label('Result:')} ${pass('PASS')}` : `${label('Result:')} ${fail('FAIL')}`);
			if (!passed)
				console.log(`${label('Actual clipboard text:')} ${actualText(escapeForDisplay(actual))}`);
			console.log('');
		}
	} finally {
		rl.close();
		fixtureServer.close();
	}

	const passedCount = results.filter(result => result.passed).length;
	console.log(heading('=== Clipboard API probe summary ==='));
	printSettingLine('Passed', String(passedCount));
	printSettingLine('Failed', String(results.length - passedCount));
	printSettingLine('Total', String(results.length));
	process.exitCode = passedCount === results.length ? 0 : 1;
}

if (isHelpMode) {
	console.log(`Clipboard verification script

Commands:
  --list
      Show the expected clipboard text for every selected format and line-break combination.

  --check
      Interactively copy each case and compare the Windows clipboard with the expected text.

  --api-probe
      Compare direct Chrome Clipboard API writes with the raw Windows clipboard.

Options:
  --method quick|popup|both
      Quick copy means the toolbar button or a shortcut.
      Popup copy means the Copy button inside the popup.
  --format <format>
      Limit checks to one of: url, csv, tsv, json, markdown-link,
      markdown-list, markdown-table, html-link, html-list.
  --line-break LF|CRLF|CR
      Limit checks to one line-break setting.
  --report <file-name.json>
      Write machine-readable PASS/FAIL results to a JSON file.
  --no-color
      Disable ANSI colors even when standard output is a terminal.

When standard output is a terminal, headings are cyan, setting values are
yellow, expected text uses the terminal's normal text color, PASS is green,
and FAIL is red. NO_COLOR or a redirected output stream disables colors
automatically.

Examples:
  node scripts/verify-copy-paths.mjs --list
  node scripts/verify-copy-paths.mjs --check --method both
  node scripts/verify-copy-paths.mjs --api-probe
  node scripts/verify-copy-paths.mjs --check --method quick --format csv --line-break CRLF
  node scripts/verify-copy-paths.mjs --check --method both --report copy-verification.json

Full instructions:
  docs/poc/CLIPBOARD_VERIFICATION.md`);
} else if (isApiProbeMode) {
	await runClipboardApiProbe();
} else if (isListMode) {
	printMatrix(getMatrix());
} else {
	await runInteractiveCheck();
}
