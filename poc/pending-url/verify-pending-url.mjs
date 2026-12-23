import { readFileSync } from "node:fs";
import http from "node:http";
import readline from "node:readline/promises";
import { spawnSync } from "node:child_process";
import { stdin as input, stdout as output } from "node:process";

const host = "127.0.0.1";
const port = 41742;
const fixtureUrl = `http://${host}:${port}/`;
const worksheetHtmlUrl = new URL("./pending-url-verification.html", import.meta.url);
const fixtureHtmlUrl = new URL("./pending-url-fixture.html", import.meta.url);
const worksheetHtml = readFileSync(worksheetHtmlUrl, "utf8");
const fixtureHtml = readFileSync(fixtureHtmlUrl, "utf8");
let loadingFixtureSequence = 0;

function openUrl(url) {
	const result = spawnSync("rundll32.exe", ["url.dll,FileProtocolHandler", url], {
		windowsHide: true,
	});
	if (result.status !== 0)
		throw new Error("Failed to open the verification URL.");
}

const server = http.createServer((request, response) => {
	const url = new URL(request.url ?? "/", fixtureUrl);
	if (url.pathname === "/api/open-loading-fixture") {
		loadingFixtureSequence++;
		const loadingUrl = `${fixtureUrl}loading?sequence=${loadingFixtureSequence}`;
		openUrl(loadingUrl);
		response.writeHead(200, {
			"Cache-Control": "no-store",
			"Content-Type": "application/json; charset=utf-8",
		});
		response.end(JSON.stringify({ ok: true, url: loadingUrl }));
		return;
	}
	if (url.pathname === "/loading") {
		setTimeout(() => {
			response.writeHead(200, {
				"Cache-Control": "no-store",
				"Content-Type": "text/html; charset=utf-8",
			});
			response.end(fixtureHtml);
		}, 30000);
		return;
	}
	response.writeHead(200, {
		"Cache-Control": "no-store",
		"Content-Type": "text/html; charset=utf-8",
	});
	response.end(url.pathname === "/worksheet" ? worksheetHtml : fixtureHtml);
});

server.listen(port, host, () => {
	openUrl(`${fixtureUrl}worksheet`);
	console.log(`pendingUrl verification worksheet opened at ${fixtureUrl}worksheet`);
	console.log("Enter after reviewing and recording the results to stop the server.");
});

const prompt = readline.createInterface({ input, output });
await prompt.question("");
prompt.close();
server.close();
