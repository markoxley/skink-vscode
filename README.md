# Skink Language Support for VS Code

Provides syntax highlighting, snippets, language server integration, debugging, and testing for the [Skink](https://github.com/markoxley/skink) programming language.

## Features

- **Language Server (LSP)** — Full IDE features via `skink-lsp` (written in Skink itself):
  - **Diagnostics** — Real-time error checking as you type
  - **Completion** — Keywords, snippets, identifiers, and built-in types/functions
  - **Hover** — Type information and function signatures on hover
  - **Go to Definition** — Jump to symbol definitions
  - **Document Symbols** — Outline view of functions, structs, enums, and constants
  - **Semantic Tokens** — Enhanced syntax highlighting based on semantic analysis
  - **Document Highlights** — Highlight all occurrences of a symbol
  - **References** — Find all references to a symbol
  - **Rename** — Rename symbols across the document

- **Formatting** — The extension registers itself as a VS Code formatter for
  `.skink` files, so it works just like any other formatter:
  - Use **Format Document** (`Shift+Alt+F`) or **Format Selection** (`Ctrl+K Ctrl+F`)
  - Enable **Format on Save** with `"editor.formatOnSave": true`
  - Set it as the default formatter with `"editor.defaultFormatter": "skink-lang.skink-lang"`
  - Pick it from the **Format Document With...** context menu
  - Runs in the extension host — no language server required
  - Consistent 4-space indentation, trailing-whitespace trimming, and
    bracket-based indent adjustment (mirrors `skink-lsp`'s formatting)

- **Syntax Highlighting** — Full TextMate grammar covering:
  - Keywords (`fn`, `pub`, `struct`, `enum`, `if`, `for`, `match`, `defer`, `unsafe`, `async`, `await`, `spawn`, `select`, `comptime`, `ruleset`, `service`, `extern`, etc.)
  - Primitive types (`int`, `int8`–`int64`, `uint`, `uint8`–`uint64`, `float`, `bool`, `string`, `bytes`, `void`)
  - Collection types (`chan`, `tensor`, `set`, `[]T`, `map`)
  - Attributes (`[packed]`, `[cuda]`, `[inline]`, etc.)
  - String interpolation with `{expression}` inside double-quoted strings
  - Numeric literals (decimal, hex `0x`, binary `0b`, octal `0o`, floats with exponent)
  - Comments (`//`, `/* */`, `///` documentation)
  - Operators (arithmetic, bitwise, logical, comparison, assignment, channel `<-`)

- **Code Snippets** — Quickly scaffold common Skink constructs:
  - `fn` / `pubfn` — function declarations
  - `struct` / `gstruct` — struct and generic struct
  - `enum` — enumeration
  - `if` / `ife` / `forin` / `forc` / `while` / `until` / `match` — control flow
  - `service` / `ruleset` — service and ruleset definitions
  - `select` / `chan` / `spawn` / `async` — concurrency primitives
  - `defer` / `unsafe` / `with` / `comptime` — statements
  - `import` / `importb` / `module` / `extern` — module system
  - `tensor` — tensor declaration
  - `errret` / `errprop` — error handling
  - `doc` — documentation comment block

- **Debugging** — Compile and debug Skink programs with CodeLLDB or the C/C++ extension:
  - Press `F5` to compile the current `.skink` file and launch the native debugger
  - Automatically detects CodeLLDB (`vadimcn.vscode-lldb`) or C/C++ Tools (`ms-vscode.cpptools`)
  - Falls back to prompting to install CodeLLDB if neither is available

- **Testing** — Run `*_test.skink` files directly from the VS Code Test Explorer:
  - Discovers tests automatically from files matching `*_test.skink`
  - Parses `fn Test*(...)` functions in each test file
  - Run all tests, a single file, or individual tests
  - Results appear inline in the editor and in the Test Explorer panel
  - Uses the `skink -t` command under the hood

- **Language Configuration**:
  - Auto-closing pairs for brackets, parentheses, and quotes
  - Comment toggling (`Ctrl+/`)
  - Indentation rules for `{}` blocks
  - Word pattern for identifier selection
  - Doc-comment continuation (`///`)

## Requirements

- **Skink compiler** — The extension looks for the `skink` executable in:
  1. `skink.compilerPath` setting
  2. Extension-relative paths (when running from the repo, e.g. `../../skink/skink`)
  3. Workspace-relative paths (`skink/skink`, `skink`, `skink-pure/skink`)
  4. Common install locations (`/usr/local/bin/skink`, `/usr/bin/skink`, `~/.local/bin/skink`)
  5. `PATH` environment variable

- **skink-lsp language server** — The extension looks for the `skink-lsp` binary in:
  1. `skink.lspPath` setting
  2. Extension-relative paths (when running from the repo, e.g. `../../skink-lsp/skink-lsp`)
  3. Workspace-relative paths (`skink-lsp/skink-lsp`, `skink-lsp/bin/skink-lsp`)
  4. `PATH` environment variable
  5. Common install locations (`/usr/local/bin/skink-lsp`, `/usr/bin/skink-lsp`, `~/.local/bin/skink-lsp`)

- **Native debugger** (for debugging) — Install one of:
  - [CodeLLDB](https://marketplace.visualstudio.com/items?itemName=vadimcn.vscode-lldb) (recommended)
  - [C/C++](https://marketplace.visualstudio.com/items?itemName=ms-vscode.cpptools)

## Configuration

| Setting                          | Description                                                                           |
| -------------------------------- | ------------------------------------------------------------------------------------- |
| `skink.compilerPath`             | Absolute path to the `skink` compiler executable                                      |
| `skink.skinkHome`                | Directory containing `lib/` and `std/` (sets `SKINK_HOME` env var)                   |
| `skink.lspPath`                  | Absolute path to the `skink-lsp` language server binary                               |
| `skink.enableLSP`                | Enable/disable the language server (default: `true`)                                 |
| `skink.format.enable`            | Register the extension as a formatter for `.skink` files (default: `true`)           |
| `skink.format.indentSize`        | Spaces per indent level (defaults to the editor's `tabSize`)                         |
| `skink.format.insertSpaces`      | Indent with spaces instead of tabs (defaults to the editor's `insertSpaces`)         |
| `skink.format.trimTrailingWhitespace` | Remove trailing whitespace from each line (default: `true`)                     |
| `skink.format.ensureFinalNewline`| Ensure the file ends with a trailing newline (default: `true`)                       |

Example `settings.json`:

```json
{
  "skink.compilerPath": "/home/user/skink/skink",
  "skink.skinkHome": "/home/user/skink",
  "skink.lspPath": "/home/user/skink-lsp/skink-lsp",
  "editor.defaultFormatter": "skink-lang.skink-lang",
  "editor.formatOnSave": true,
  "skink.format.indentSize": 4
}
```

## Launch Configuration

Add to your workspace `.vscode/launch.json`:

```json
{
  "type": "Skink",
  "request": "launch",
  "name": "Debug Skink File",
  "program": "${file}",
  "compilerPath": "${workspaceFolder}/skink/compiler/cmd/skink/skink",
  "skinkHome": "${workspaceFolder}/skink/compiler"
}
```


## Baby-Skink Embedded Projects

This extension remains the single owner of ordinary Skink language support.
The separate **Baby-Skink Embedded Tools** extension (`skink-lang.baby-skink`)
builds on it rather than duplicating grammar, completion, formatting, or
diagnostics.

For embedded projects:

- install this extension **0.6.3+**;
- install `skink-lsp` **0.2.123+**;
- install the Baby-Skink CLI **0.2.0+**;
- declare the project with a `[baby-skink]` section in the nearest
  `skink.toml`.

The Baby-Skink extension calls this extension's activation API with the CLI
path. This extension forwards that setting to the language server as
`initializationOptions.babySkink.cliPath`. One shared `skink-lsp` process then
resolves the nearest manifest independently for each document, so host-only
projects, embedded projects, and nested host/embedded workspaces can coexist.
A nearer manifest without `[baby-skink]` remains a host project and shadows an
outer embedded manifest.

## Installation

### From Source

1. Clone the repository
2. Open the `skink-vscode` folder in VS Code
3. Press `F5` to launch a new Extension Development Host window with the extension loaded

### VSIX Package

```bash
cd skink-vscode
npm install -g @vscode/vsce
vsce package
```

Then install the generated `.vsix` file via the Extensions panel (`Install from VSIX...`).

## File Association

Files with the `.skink` extension are automatically recognized as Skink source files.

## Example

```Skink
module example

/// Clamps a value between a minimum and maximum.
pub fn clamp(val: float, min: float, max: float) -> float {
    if val < min { return min }
    if val > max { return max }
    return val
}

fn main() -> int {
    result := clamp(15.0, 0.0, 10.0)
    print("Clamped: {result}")
    return 0
}
```

## License

MIT
