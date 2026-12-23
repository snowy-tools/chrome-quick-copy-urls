import { readFileSync } from 'node:fs';
import http from 'node:http';
import readline from 'node:readline/promises';
import { spawnSync } from 'node:child_process';
import { stdin as input, stdout as output } from 'node:process';

const host = '127.0.0.1';
const port = 41741;
const fixtureUrl = `http://${host}:${port}/`;
const fixtureHtmlUrl = new URL('./repeat-quick-copy-fixture.html', import.meta.url);
const worksheetHtmlUrl = new URL('./repeat-quick-copy-verification.html', import.meta.url);
const fixtureHtml = readFileSync(fixtureHtmlUrl, 'utf8');
const worksheetHtml = readFileSync(worksheetHtmlUrl, 'utf8');

function openUrl(url) {
	const result = spawnSync('rundll32.exe', ['url.dll,FileProtocolHandler', url], {
		windowsHide: true,
	});
	if (result.status !== 0)
		throw new Error(`Failed to open ${url}.`);
}

function openFixtureTabs() {
	for (const name of ['quick-copy-a', 'quick-copy-b']) {
		openUrl(`${fixtureUrl}${encodeURIComponent(name)}?name=${encodeURIComponent(name)}`);
	}
}

const server = http.createServer((request, response) => {
	const url = new URL(request.url ?? '/', fixtureUrl);
	if (url.pathname === '/api/open-fixture-tabs') {
		if (request.method !== 'POST') {
			response.writeHead(405, { 'Content-Type': 'application/json; charset=utf-8' });
			response.end(JSON.stringify({ ok: false, error: 'POST required.' }));
			return;
		}
		try {
			openFixtureTabs();
			response.writeHead(200, {
				'Cache-Control': 'no-store',
				'Content-Type': 'application/json; charset=utf-8',
			});
			response.end(JSON.stringify({
				ok: true,
				tabs: [
					'quick-copy-a',
					'quick-copy-b',
				],
			}));
		} catch (error) {
			response.writeHead(500, {
				'Cache-Control': 'no-store',
				'Content-Type': 'application/json; charset=utf-8',
			});
			response.end(JSON.stringify({
				ok: false,
				error: error instanceof Error ? error.message : String(error),
			}));
		}
		return;
	}
	response.writeHead(200, {
		'Cache-Control': 'no-store',
		'Content-Type': 'text/html; charset=utf-8',
	});
	if (url.pathname === '/worksheet') {
		response.end(worksheetHtml);
		return;
	}
	response.end(fixtureHtml);
});

server.listen(port, host, () => {
	openUrl(`${fixtureUrl}worksheet`);
	
	console.log(`Quick copy popup verification worksheet opened at ${fixtureUrl}worksheet`);
	console.log('Use the Open fixture tabs button in Step 2 of the worksheet.');
	console.log('Enter after reviewing and recording the results to stop the server.');
});

const prompt = readline.createInterface({ input, output });
await prompt.question('');
prompt.close();
server.close();
