/**
 * Vercel Ignored Build Step, run from each app's root directory via the
 * `ignoreCommand` in its `vercel.json`.
 *
 * Skips the deployment when every changed file is Markdown. Vercel reads the
 * exit code: 0 skips the build, 1 runs it. Any uncertainty runs the build.
 */
import { execFileSync } from "node:child_process";

const PRODUCTION_BRANCH = "main";

function git(cwd, ...args) {
	return execFileSync("git", args, {
		cwd,
		encoding: "utf8",
		env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
		stdio: ["ignore", "pipe", "pipe"],
		timeout: 60_000,
	}).trim();
}

/** Vercel clones only recent commits, so fetch the history needed to compare. */
function fetchProductionBranch({ cwd, env, repoUrl }) {
	const isShallow = git(cwd, "rev-parse", "--is-shallow-repository") === "true";

	git(
		cwd,
		"fetch",
		"--quiet",
		"--no-tags",
		...(isShallow ? ["--unshallow"] : []),
		repoUrl,
		PRODUCTION_BRANCH,
		// A force push can leave the last deployed commit outside the branch.
		...(env.VERCEL_GIT_PREVIOUS_SHA ? [env.VERCEL_GIT_PREVIOUS_SHA] : []),
	);

	return git(cwd, "rev-parse", "FETCH_HEAD");
}

/** Returns the `[from, to]` commits to compare, starting with this deployment. */
function getComparisons({ cwd, env, repoUrl }) {
	const previousSha = env.VERCEL_GIT_PREVIOUS_SHA;

	if (env.VERCEL_ENV === "production") {
		// Comparing with the last successful deployment, rather than the previous
		// commit, keeps app changes from a failed deployment from being skipped.
		if (!previousSha) {
			throw new Error("no previous production deployment to compare with");
		}
		fetchProductionBranch({ cwd, env, repoUrl });
		return [[previousSha, "HEAD"]];
	}

	if (env.VERCEL_ENV === "preview") {
		const productionSha = fetchProductionBranch({ cwd, env, repoUrl });
		// The last preview is checked too: if it has app changes that the branch
		// has since reverted, skipping would leave them live on the preview URL.
		return ["HEAD", ...(previousSha ? [previousSha] : [])].map((commit) => [
			git(cwd, "merge-base", productionSha, commit),
			commit,
		]);
	}

	throw new Error(`unexpected VERCEL_ENV "${env.VERCEL_ENV ?? ""}"`);
}

function getChangedFiles(cwd, from, to) {
	// --no-renames lists both paths, so renaming `a.ts` to `a.md` still builds.
	return git(cwd, "diff", "--no-renames", "--name-only", "-z", from, to)
		.split("\0")
		.filter(Boolean);
}

function getBuildDecision({ cwd, env, repoUrl }) {
	try {
		const comparisons = getComparisons({ cwd, env, repoUrl }).map(
			([from, to]) => ({ from, to, files: getChangedFiles(cwd, from, to) }),
		);

		for (const { from, to, files } of comparisons) {
			const otherFile = files.find((file) => !file.endsWith(".md"));
			if (otherFile) {
				return {
					skip: false,
					reason: `${otherFile} changed between ${from} and ${to}`,
				};
			}
		}

		const [{ from, files }] = comparisons;
		if (files.length === 0) {
			return { skip: false, reason: `no changes since ${from}` };
		}
		return {
			skip: true,
			reason: `only Markdown changed since ${from} (files: ${files.length})`,
		};
	} catch (error) {
		return { skip: false, reason: `could not compare: ${error.message}` };
	}
}

const { VERCEL_GIT_REPO_OWNER, VERCEL_GIT_REPO_SLUG } = process.env;
const { skip, reason } = getBuildDecision({
	cwd: process.cwd(),
	env: process.env,
	repoUrl: `https://github.com/${VERCEL_GIT_REPO_OWNER}/${VERCEL_GIT_REPO_SLUG}.git`,
});

console.log(`${skip ? "Skipping" : "Running"} build: ${reason}`);
process.exit(skip ? 0 : 1);
