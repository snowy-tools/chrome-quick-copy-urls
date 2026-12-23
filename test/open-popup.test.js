import assert from "node:assert/strict";
import test from "node:test";

import { openPopup } from "../src/background/open-popup.js";

test("openPopup reports success and restores the popup assignment", async () => {
	const calls = [];
	const action = {
		setPopup(value) {
			calls.push(["setPopup", value]);
		},
		openPopup() {
			calls.push(["openPopup"]);
		},
	};
	
	assert.equal(await openPopup(action), "displayed");
	assert.deepEqual(calls, [
		["setPopup", { popup: "src/popup/popup.html" }],
		["openPopup"],
		["setPopup", { popup: "" }],
	]);
});

test("openPopup reports an already-open popup without warning", async () => {
	let unexpectedFailure;
	const action = {
		setPopup() {
		},
		openPopup() {
			throw new Error("Could not find an active browser window");
		},
	};
	
	assert.equal(
		await openPopup(action, (error) => {
			unexpectedFailure = error;
		}),
		"already-open",
	);
	assert.equal(unexpectedFailure, undefined);
});

test("openPopup reports a general failure and invokes the warning callback", async () => {
	let unexpectedFailure;
	const action = {
		setPopup() {
		},
		openPopup() {
			throw new Error("Popup display is blocked");
		},
	};
	
	assert.equal(
		await openPopup(action, (error) => {
			unexpectedFailure = error;
		}),
		"failed",
	);
	assert.equal(unexpectedFailure.message, "Popup display is blocked");
});

test("openPopup reports failure when the API is unavailable", async () => {
	assert.equal(await openPopup({
		setPopup() {
		},
	}), "failed");
});
