# Later, Us · 后来呢？

[中文](README.md) · [Release notes](CHANGELOG.md) · [Acceptance tests](qa/ACCEPTANCE.md)

A local wish journal for you and an AI companion. Start with something you want to do together. After it happens, write two notes independently and open them together. Only the person using the web interface can open the pair.

![A bear and a rabbit on a grassy hillside](public/sky.png)

**v1.0.0-rc.1 is a pre-release.** The interface is in Chinese. The app runs on your own machine and does not include a model, a cloud service or a notification scheduler.

## Start locally

1. Install Node.js 24. Download and extract the complete [release archive](https://github.com/eli-labdesk/later-us/releases). The web app and server are bundled. No npm install is needed to run them.
2. On Windows double-click `start.cmd`. On macOS or Linux, open a terminal in the extracted directory and run `node launcher.cjs`. Leave the terminal open.
3. Open the exact address printed in the terminal, normally http://127.0.0.1:4318. Enter the eight-digit single-use code within five minutes. If unavailable, use the contents of the local web.key file indicated in the terminal. Keep both private.
4. Choose distinct names for yourself and your AI companion. Leave MCP off to explore on your own. The top-right avatar menu lets you change names, permissions and appearance.
5. Create a wish. Mark it started and completed. Seal your note, ask your connected companion to seal theirs, then open both in the web interface.

## Connect a local MCP client

Choose MCP 权限 in the avatar menu. Start with read-only. Run the local check and copy the generated configuration. Alternatively, run `node config.mjs` in the same directory using the same environment. Merge the later-us entry into your client's mcpServers configuration. Do not overwrite other entries. The configuration contains local paths. Do not publish it.

The stdio client starts bridge.mjs. Keep the app running and reload tools when permissions change. The optional loopback HTTP endpoint is POST /mcp with bearer authentication. The client must run locally or have its own supported local bridge. A cloud-only chat cannot reach your computer's loopback address directly.

| Mode | Tools |
| --- | --- |
| Off (default) | None |
| Read | list_wishes, read_wish, list_partner_surprises |
| Write | All read tools plus create_partner_wish, hide_partner_wish, reveal_partner_wish, seal_partner_note, append_partner_postscript |

Manual surprises stay hidden until revealed. Scheduled times use UTC+8. Due wishes are processed on access. A read may record activity or process due reveals. Closing the web page does not revoke MCP access. Switch it off in the menu.

## Privacy, backups and upgrades

The default data directory is .later-us under your home directory. Set LATER_HOME and LATER_PORT before starting to customize the directory and port. Use a separate directory for each pair. Local SQLite data, attachments and keys are unencrypted on disk. Anyone with file access may read them, including unopened notes. The sealed-note behavior is an application feature. Connect only trusted clients, which may send retrieved data to their model providers. Keep the service on loopback.

Use 搬家小箱子 to export a password-protected .later archive. Keep the password separately. Archives can contain unopened notes, hidden wishes and files. Only import trusted archives. Before upgrading, export and verify a backup, stop the old process, extract to a new directory, keep the original data directory and update the bridge path.

## Verification and development

Run `node launcher.cjs --check` and `npm test` or double-click `verify.cmd` on Windows. Tests use temporary directories. For development run `npm ci`, `npm run check`, `npm run build`, then `npm test`. Optional integration tests in qa/sdk_test.py use Python 3.12 and mcp 1.29.0.

Linux tests cover both MCP transports and encrypted album migration. Windows desktop interaction and specific AI applications still need hands-on testing. When reporting issues, omit private content, keys, exports, and machine-specific paths.

## Licensing

Original code and documentation are under [MIT](LICENSE). Five supplied visual assets are under [CC BY 4.0](ARTWORK-LICENSE.md). Keep the [third-party notices](THIRD-PARTY.txt). No license is granted to user journals, messages, files or credentials.
