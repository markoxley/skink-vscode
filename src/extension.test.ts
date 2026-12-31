import * as assert from 'assert';
import { babySkinkInitializationOptions, discoverTestDeclarations, languageServerVersion, parseTestOutput } from './extension';



describe('languageServerVersion', () => {
	it('reads the version reported by skink-lsp initializeResult', () => {
		assert.strictEqual(languageServerVersion({ serverInfo: { version: '0.2.123' } }), '0.2.123');
	});

	it('returns undefined for older servers or missing initialize results', () => {
		assert.strictEqual(languageServerVersion({}), undefined);
		assert.strictEqual(languageServerVersion(undefined), undefined);
	});
});

describe('babySkinkInitializationOptions', () => {
	it('maps the public Baby-Skink API config to the skink-lsp contract', () => {
		assert.deepStrictEqual(
			babySkinkInitializationOptions({ path: ' /opt/baby-skink/bin/baby-skink ', moduleHome: ' /opt/baby-skink/home ' }),
			{
				babySkink: {
					cliPath: '/opt/baby-skink/bin/baby-skink',
					moduleHome: '/opt/baby-skink/home',
				},
			},
		);
	});

	it('omits empty moduleHome so skink-lsp can discover it', () => {
		assert.deepStrictEqual(
			babySkinkInitializationOptions({ path: '/usr/local/bin/baby-skink', moduleHome: '  ' }),
			{ babySkink: { cliPath: '/usr/local/bin/baby-skink' } },
		);
	});

	it('clears embedded configuration for undefined or empty compiler paths', () => {
		assert.strictEqual(babySkinkInitializationOptions(undefined), undefined);
		assert.strictEqual(babySkinkInitializationOptions({ path: '   ' }), undefined);
	});
});

describe('discoverTestDeclarations', () => {
	it('discovers real test declarations', () => {
		const declarations = discoverTestDeclarations('fn TestFoo() {}\npub fn TestBar() {}');
		assert.deepStrictEqual(declarations, [
			{ name: 'TestFoo', line: 0 },
			{ name: 'TestBar', line: 1 },
		]);
	});

	it('ignores declarations embedded in escaped string fixtures', () => {
		const content = [
			'fn TestModuleNameOf() {',
			'\ttesting.AssertEqualString("pub fn TestX() {\\n}\\n", actual)',
			'\ttesting.AssertEqualString("module alpha_test\\n\\npub fn TestX() {\\n}\\n", actual)',
			'}',
		].join('\n');
		assert.deepStrictEqual(discoverTestDeclarations(content), [
			{ name: 'TestModuleNameOf', line: 0 },
		]);
	});

	it('ignores declarations in raw multiline strings', () => {
		const content = [
			'const fixture = `',
			'pub fn TestX() {}',
			'`',
			'fn TestReal() {}',
		].join('\n');
		assert.deepStrictEqual(discoverTestDeclarations(content), [
			{ name: 'TestReal', line: 3 },
		]);
	});

	it('ignores declarations in line and block comments', () => {
		const content = [
			'// fn TestLineComment() {}',
			'/*',
			'pub fn TestBlockComment() {}',
			'*/',
			'fn TestReal() {}',
		].join('\n');
		assert.deepStrictEqual(discoverTestDeclarations(content), [
			{ name: 'TestReal', line: 4 },
		]);
	});

	it('keeps only the first duplicate test name so item IDs remain unique', () => {
		const declarations = discoverTestDeclarations('fn TestDuplicate() {}\npub fn TestDuplicate() {}');
		assert.deepStrictEqual(declarations, [{ name: 'TestDuplicate', line: 0 }]);
	});
});

describe('parseTestOutput', () => {
	it('marks tests as passed when PASS line is found', () => {
		const lines = ['PASS TestFoo', 'PASS TestBar'];
		const results = parseTestOutput(lines, ['TestFoo', 'TestBar']);
		assert.strictEqual(results.get('TestFoo'), 'pass');
		assert.strictEqual(results.get('TestBar'), 'pass');
	});

	it('marks tests as failed when FAIL line is found', () => {
		const lines = ['FAIL TestFoo', 'PASS TestBar'];
		const results = parseTestOutput(lines, ['TestFoo', 'TestBar']);
		assert.strictEqual(results.get('TestFoo'), 'fail');
		assert.strictEqual(results.get('TestBar'), 'pass');
	});

	it('marks test as failed when FAIL: line mentions test name', () => {
		const lines = ['FAIL: AssertTrue failed: TestFoo assertion failed'];
		const results = parseTestOutput(lines, ['TestFoo', 'TestBar']);
		assert.strictEqual(results.get('TestFoo'), 'fail');
		assert.strictEqual(results.get('TestBar'), undefined);
	});

	it('does not mark TestFoo as failed when TestFooBar fails (no false positives)', () => {
		// The old substring matcher would match "TestFoo" inside "TestFooBar".
		// The new parser uses word-boundary matching via startsWith.
		const lines = ['FAIL TestFooBar'];
		const results = parseTestOutput(lines, ['TestFoo', 'TestFooBar']);
		assert.strictEqual(results.get('TestFooBar'), 'fail');
		assert.strictEqual(results.get('TestFoo'), undefined);
	});

	it('does not mark a test as failed just because FAIL appears in output', () => {
		// The old code would mark ALL tests failed if "FAIL" appeared anywhere.
		const lines = ['some random FAIL text', 'PASS TestFoo'];
		const results = parseTestOutput(lines, ['TestFoo']);
		assert.strictEqual(results.get('TestFoo'), 'pass');
	});

	it('handles empty output', () => {
		const results = parseTestOutput([], ['TestFoo']);
		assert.strictEqual(results.get('TestFoo'), undefined);
	});

	it('handles multiple FAIL: lines for the same test', () => {
		const lines = [
			'FAIL: AssertEqualInt failed: expected 1, got 2 - TestFoo',
			'FAIL: AssertTrue failed: TestFoo second assertion',
		];
		const results = parseTestOutput(lines, ['TestFoo']);
		assert.strictEqual(results.get('TestFoo'), 'fail');
	});
});
