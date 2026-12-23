import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

const SCRIPT = fileURLToPath(
	new URL("./vercel-ignore-build.mjs", import.meta.url),
);

let root;
let origin;
let cloneCount;

function git(...args) {
	return execFileSync(
		"git",
		["-c", "user.name=Test", "-c", "user.email=test@example.com", ...args],
		{ cwd: origin, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
	).trim();
}

function commit(file, content = `${file} ${Math.random()}`) {
	const path = join(origin, file);
	mkdirSync(dirname(path), { recursive: true });
	writeFileSync(path, content);
	git("add", "-A");
	git("commit", "--quiet", "-m", `Change ${file}`);
	return git("rev-parse", "HEAD");
}

/** Mirrors Vercel: a shallow, single-branch clone, run from the app directory. */
function decide(branch, env) {
	const repoUrl = pathToFileURL(origin).href;
	const clone = join(root, `clone-${cloneCount++}`);
	git("clone", "--quiet", "--depth=2", "--branch", branch, repoUrl, clone);

	const { status, stdout } = spawnSync(process.execPath, [SCRIPT], {
		cwd: join(clone, "apps/demo"),
		encoding: "utf8",
		env: {
			PATH: process.env.PATH,
			VERCEL_GIT_REPO_OWNER: "acme",
			VERCEL_GIT_REPO_SLUG: "demo",
			// Redirects the script's GitHub fetch to the local origin.
			GIT_CONFIG_COUNT: "1",
			GIT_CONFIG_KEY_0: `url.${repoUrl}.insteadOf`,
			GIT_CONFIG_VALUE_0: "https://github.com/acme/demo.git",
			...env,
		},
	});
	return { status, output: stdout.trim() };
}

const preview = (branch, previousSha = "") =>
	decide(branch, {
		VERCEL_ENV: "preview",
		VERCEL_GIT_PREVIOUS_SHA: previousSha,
	});
const production = (previousSha) =>
	decide("main", {
		VERCEL_ENV: "production",
		VERCEL_GIT_PREVIOUS_SHA: previousSha,
	});

function assertSkips({ status, output }) {
	assert.match(output, /^Skipping build: only Markdown changed/);
	assert.equal(status, 0);
}

function assertBuilds({ status, output }, reason) {
	assert.match(output, reason);
	assert.equal(status, 1);
}

beforeEach(() => {
	root = mkdtempSync(join(tmpdir(), "vercel-ignore-build-"));
	origin = join(root, "origin");
	cloneCount = 0;
	mkdirSync(origin);
	git("init", "--quiet", "--initial-branch=main");
	commit("apps/demo/page.ts", "export const page = 'a page to rename';\n");
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

test("preview skips a Markdown-only branch, even when main has moved on", () => {
	git("checkout", "--quiet", "-b", "docs");
	commit("README.md");
	commit("apps/demo/specs/spec.md");
	commit(".agents/skills/example/SKILL.md");
	git("checkout", "--quiet", "main");
	commit("apps/demo/page.ts");

	assertSkips(preview("docs"));
});

test("preview builds when an app change is older than the shallow clone", () => {
	git("checkout", "--quiet", "-b", "feature");
	commit("apps/demo/page.ts");
	commit("one.md");
	commit("two.md");
	commit("three.md");

	assertBuilds(preview("feature"), /apps\/demo\/page\.ts changed/);
});

test("preview builds when a source file is renamed to Markdown", () => {
	git("checkout", "--quiet", "-b", "rename");
	git("mv", "apps/demo/page.ts", "apps/demo/page.md");
	commit("apps/demo/keep.md");

	assertBuilds(preview("rename"), /apps\/demo\/page\.ts changed/);
});

test("preview builds when the last preview has a since-reverted app change", () => {
	git("checkout", "--quiet", "-b", "reverted");
	const previewed = commit("apps/demo/page.ts");
	git("revert", "--no-edit", "HEAD");
	const reverted = commit("README.md");
	commit("docs.md");

	assertBuilds(preview("reverted", previewed), /apps\/demo\/page\.ts changed/);
	assertSkips(preview("reverted", reverted));
});

test("preview builds when main already contains the last preview", () => {
	git("checkout", "--quiet", "-b", "merged");
	const previewed = commit("apps/demo/page.ts");
	git("revert", "--no-edit", "HEAD");
	git("branch", "--force", "main", "HEAD");
	commit("README.md");

	assertBuilds(preview("merged", previewed), /no changes/);
});

test("preview skips a Markdown-only branch rebased over app changes", () => {
	git("checkout", "--quiet", "-b", "rebased");
	const previewed = commit("README.md");
	git("checkout", "--quiet", "main");
	commit("apps/demo/page.ts");
	git("checkout", "--quiet", "rebased");
	git("rebase", "--quiet", "main");

	assertSkips(preview("rebased", previewed));
});

test("production compares with the last successful deployment", () => {
	const deployed = git("rev-parse", "HEAD");
	const undeployed = commit("apps/demo/page.ts");
	commit("one.md");
	commit("two.md");
	commit("three.md");

	assertBuilds(production(deployed), /apps\/demo\/page\.ts changed/);
	assertSkips(production(undeployed));
});

test("builds when there is no reliable comparison", () => {
	const head = commit("README.md");

	assertBuilds(production(head), /no changes/);
	assertBuilds(production(""), /could not compare/);
	assertBuilds(production("0".repeat(40)), /could not compare/);
	assertBuilds(decide("main", {}), /could not compare/);

	git("checkout", "--quiet", "-b", "docs");
	commit("docs.md");
	assertBuilds(preview("docs", "0".repeat(40)), /could not compare/);
});
