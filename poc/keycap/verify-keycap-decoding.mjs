import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import http from 'node:http';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';

const host = '127.0.0.1';
const port = 41740;
const fixtureUrl = `http://${host}:${port}/`;
const htmlUrl = new URL('./keycap-tab.html', import.meta.url);
const html = readFileSync(htmlUrl, 'utf8');
const worksheetUrl = new URL('./keycap-verification.html', import.meta.url);
const worksheetHtml = readFileSync(worksheetUrl, 'utf8');
const rootUrl = new URL('../../', import.meta.url);

const server = http.createServer((request, response) => {
	const url = new URL(request.url ?? '/', fixtureUrl);
	if (url.pathname === '/keycap-verification.html') {
		response.writeHead(200, {
			'Cache-Control': 'no-store',
			'Content-Type': 'text/html; charset=utf-8',
		});
		response.end(worksheetHtml);
		return;
	}
	if (url.pathname.startsWith('/src/')) {
		const relativePath = url.pathname.slice('/src/'.length);
		const fileUrl = new URL(`src/${relativePath}`, rootUrl);
		try {
			const content = readFileSync(fileUrl);
			response.writeHead(200, {
				'Cache-Control': 'no-store',
				'Content-Type': 'text/javascript; charset=utf-8',
			});
			response.end(content);
		} catch {
			response.writeHead(404);
			response.end('Not found');
		}
		return;
	}

	response.writeHead(200, {
		'Cache-Control': 'no-store',
		'Content-Type': 'text/html; charset=utf-8',
	});
	response.end(html);
});

server.listen(port, host, () => {
	const cases = [
		['hash', '%23%EF%B8%8F%E2%83%A3'],
		['asterisk', '%2A%EF%B8%8F%E2%83%A3'],
		['digit', '1%EF%B8%8F%E2%83%A3'],
	];

	for (const [name, value] of cases) {
		const url = `${fixtureUrl}${encodeURIComponent(`${name} keycap`)}?case=${encodeURIComponent(name)}&value=${value}`;
		const result = spawnSync('rundll32.exe', ['url.dll,FileProtocolHandler', url], {
			windowsHide: true,
		});
		if (result.status !== 0) {
			server.close();
			throw new Error(`Failed to open the ${name} keycap fixture.`);
		}
	}

	const worksheet = spawnSync('rundll32.exe', ['url.dll,FileProtocolHandler', `${fixtureUrl}keycap-verification.html`], {
		windowsHide: true,
	});
	if (worksheet.status !== 0) {
		server.close();
		throw new Error('Failed to open the keycap verification worksheet.');
	}

	console.log(`Keycap verification fixture opened at ${fixtureUrl}`);
	console.log('Enter after reviewing and recording the cases to stop the server.');
});

const prompt = readline.createInterface({ input, output });
await prompt.question('');
prompt.close();
server.close();
