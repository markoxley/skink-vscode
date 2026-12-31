import * as assert from 'assert';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { SkinkTestController } from './extension';

// Minimal child_process spawn mock that emits stdout and exits immediately.
function makeMockSpawn() {
	const calls: any[] = [];
	const originalSpawn = require('child_process').spawn;
	const mockSpawn = (command: string, args: string[], options: any) => {
		calls.push({ command, args, options });
		const stdout: any = { on: (event: string, cb: (data: Buffer) => void) => {
			if (event === 'data') {
				process.nextTick(() => cb(Buffer.from('PASS TestFoo\n')));
			}
		} };
		const stderr: any = { on: () => {} };
		const child: any = {
			stdout,
			stderr,
			on: (event: string, cb: () => void) => {
				if (event === 'exit') {
					process.nextTick(cb);
				}
			},
			kill: () => {},
		};
		return child;
	};
	return { calls, mockSpawn, originalSpawn };
}

describe('SkinkTestController memory hygiene', () => {
	let tmpDir: string;
	let savedPATH: string;
	let controller: SkinkTestController;
	let spawnMock: ReturnType<typeof makeMockSpawn>;

	beforeEach(() => {
		tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skink-test-'));
		// Create a fake skink compiler on PATH so runFile reaches runTestFile.
		const fakeCompiler = path.join(tmpDir, 'skink');
		fs.writeFileSync(fakeCompiler, '#!/bin/sh\necho PASS TestFoo\n', { mode: 0o755 });
		savedPATH = process.env.PATH || '';
		process.env.PATH = tmpDir + path.delimiter + savedPATH;

		spawnMock = makeMockSpawn();
		require('child_process').spawn = spawnMock.mockSpawn;

		controller = new SkinkTestController();
	});

	afterEach(() => {
		require('child_process').spawn = spawnMock.originalSpawn;
		process.env.PATH = savedPATH;
		fs.rmSync(tmpDir, { recursive: true, force: true });
		controller.dispose();
	});

	it('does not surface fixture text as duplicate test items', async () => {
		const testFile = path.join(tmpDir, 'fixture_test.skink');
		fs.writeFileSync(testFile, [
			'fn TestModuleNameOf() {',
			'\ttesting.AssertEqualString("pub fn TestX() {\\n}\\n", actual)',
			'\ttesting.AssertEqualString("module alpha_test\\n\\npub fn TestX() {\\n}\\n", actual)',
			'}',
		].join('\n'));
		const children: any[] = [];
		const fileItem: any = {
			uri: (require('vscode') as any).Uri.file(testFile),
			children: { replace: (items: any[]) => children.push(...items) },
			canResolveChildren: true,
		};

		await controller.parseTestsInFile(fileItem);

		assert.deepStrictEqual(children.map((child) => child.label), ['TestModuleNameOf']);
		assert.strictEqual(new Set(children.map((child) => child.id)).size, children.length);
	});

	it('deduplicates repeated source declarations before creating test items', async () => {
		const testFile = path.join(tmpDir, 'duplicates_test.skink');
		fs.writeFileSync(testFile, 'fn TestDuplicate() {}\npub fn TestDuplicate() {}\n');
		const children: any[] = [];
		const fileItem: any = {
			uri: (require('vscode') as any).Uri.file(testFile),
			children: { replace: (items: any[]) => children.push(...items) },
			canResolveChildren: true,
		};

		await controller.parseTestsInFile(fileItem);

		assert.deepStrictEqual(children.map((child) => child.label), ['TestDuplicate']);
	});

	it('prefers the workspace-local compiler over PATH when running tests', async () => {
		const vscode = require('vscode');
		const originalGetWorkspaceFolder = vscode.workspace.getWorkspaceFolder;
		const projectDir = path.join(tmpDir, 'project');
		fs.mkdirSync(projectDir, { recursive: true });
		const workspaceCompiler = path.join(projectDir, 'skink');
		fs.writeFileSync(workspaceCompiler, '#!/bin/sh\nexit 0\n', { mode: 0o755 });
		fs.mkdirSync(path.join(projectDir, 'std'), { recursive: true });
		fs.writeFileSync(path.join(projectDir, 'std', 'json.skink'), 'module json\n');
		vscode.workspace.getWorkspaceFolder = (uri: any) =>
			uri.fsPath.startsWith(projectDir) ? { uri: vscode.Uri.file(projectDir) } : undefined;
		const savedSkinkHome = process.env.SKINK_HOME;
		delete process.env.SKINK_HOME;

		try {
			const testFile = path.join(projectDir, 'foo_test.skink');
			fs.writeFileSync(testFile, 'fn TestFoo() {}');
			await controller.runFile((require('vscode') as any).Uri.file(testFile));

			assert.strictEqual(spawnMock.calls.length, 1, 'expected one test process');
			assert.strictEqual(spawnMock.calls[0].command, workspaceCompiler);
			assert.strictEqual(spawnMock.calls[0].options.env.SKINK_HOME, path.join(projectDir, 'std'));
		} finally {
			vscode.workspace.getWorkspaceFolder = originalGetWorkspaceFolder;
			if (savedSkinkHome === undefined) {
				delete process.env.SKINK_HOME;
			} else {
				process.env.SKINK_HOME = savedSkinkHome;
			}
		}
	});

	it('disposes the CancellationTokenSource after runFile', async () => {
		// Track the CancellationTokenSource instances created by the test controller.
		const vscode = require('vscode');
		const originalSource = vscode.CancellationTokenSource;
		const createdSources: any[] = [];
		vscode.CancellationTokenSource = function (this: any) {
			originalSource.call(this);
			createdSources.push(this);
		};
		vscode.CancellationTokenSource.prototype = originalSource.prototype;

		try {
			const testFile = path.join(tmpDir, 'foo_test.skink');
			fs.writeFileSync(testFile, 'fn TestFoo() {}');
			const uri = (require('vscode') as any).Uri.file(testFile);
			await controller.runFile(uri);

			assert.strictEqual(createdSources.length, 1, 'expected one CancellationTokenSource');
			assert.strictEqual(createdSources[0].disposed, true, 'CancellationTokenSource should be disposed after runFile');
		} finally {
			vscode.CancellationTokenSource = originalSource;
		}
	});
});
