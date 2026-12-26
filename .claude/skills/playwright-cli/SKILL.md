---
name: playwright-cli
description: Điều khiển trình duyệt thật (headed Chrome) để explore/test app qua wrapper `.claude/bin/pw` — navigate, click, fill, snapshot, screenshot, đọc console/network. Dùng khi /spec explore app, /release browser mode, hoặc user cần test/debug UI trên browser. KHÔNG gọi playwright-cli trực tiếp.
allowed-tools: Bash(.claude/bin/pw:*) Bash(node:*)
---

# Browser Automation — wrapper `pw` cho playwright-cli

## Bắt buộc (hook `.claude/hooks/playwright-guard.js` enforce)

`pw` = `.claude/bin/pw` (chạy từ workspace root; hoặc gọi bằng absolute path). **Mọi ví dụ `pw ...` bên dưới nghĩa là `.claude/bin/pw ...`.** Gọi thẳng `playwright-cli` sẽ bị hook từ chối.

`pw` làm 3 việc mà bạn KHÔNG được tự làm khác đi:

1. **Luôn chạy tại workspace root** → `chrome-profile/` và `.playwright-cli/` (snapshots, console logs, screenshots) chỉ nằm ở root, không bao giờ trong subfolder.
2. **`pw open` luôn là headed Chrome + persistent profile ở root**: tự thêm `--browser=chrome --headed --profile=<root>/chrome-profile`. Không có `--extension` (browser trong VS Code) — bị từ chối.
3. **Giữ query params trên mọi navigation**: nếu URL user đưa có query params (token, tenant, …) thì app có thể cần chúng trên mọi trang. `pw` nhớ params theo origin (`.playwright-cli/required-params.json`) và tự append vào `open/goto/tab-new`.

```bash
# 1) Link đầy đủ do user cung cấp — navigation đầu tiên PHẢI là link này (hoặc set-url)
pw set-url 'http://localhost:3000/vi'
pw open 'http://localhost:3000/vi'

# 2) Từ đây chỉ cần path — params được append tự động
pw goto localhost:3000/pricing
pw goto /settings/estimate-rules     # (relative → dùng URL đầy đủ hoặc host:port/path)

# Tiện ích
pw params                # xem params đã nhớ
pw reset-params          # quên hết (khi user đưa link/shop khác)
```

Chưa có link đầy đủ từ user → **hỏi user**, không bịa `hmac`/`host`. Sau mỗi lệnh, nếu `Page URL:` trong output thiếu params (app redirect làm rơi) → hook sẽ cảnh báo → `pw goto` lại URL đầy đủ ngay.

Không điều hướng bằng JS (`pw eval "location.href=..."`) — bị từ chối; dùng `pw goto` hoặc click link trong UI.

## Output mặc định

Snapshot/console tự lưu vào `.playwright-cli/` ở root. Screenshot/PDF dùng `--filename=.playwright-cli/<name>.png`; khi là evidence cho TC (Release) thì lưu vào `docs/features/<group>/US-*/artifacts/`. Snapshot dạng chữ dùng để thao tác và kiểm; khi test cho story thì vẫn phải chụp ảnh làm bằng chứng theo mục "Ảnh chụp làm bằng chứng" của skill 05-release (mọi case PASS và FAIL, màn hình mới, theo vai trò, theo kích thước cửa sổ).

---

## Quick start

```bash
# open new browser
pw open
# navigate to a page
pw goto https://playwright.dev
# interact with the page using refs from the snapshot
pw click e15
pw type "page.click"
pw press Enter
# take a screenshot (evidence for every test case, see skill 05-release)
pw screenshot
# close the browser
pw close
```

## Commands

### Core

```bash
pw open
# open and navigate right away
pw open https://example.com/
pw goto https://playwright.dev
pw type "search query"
pw click e3
pw dblclick e7
# --submit presses Enter after filling the element
pw fill e5 "user@example.com"  --submit
pw drag e2 e8
# drop files or data onto an element (from outside the page)
pw drop e4 --path=./image.png
pw drop e4 --data="text/plain=hello world"
pw hover e4
pw select e9 "option-value"
pw upload ./document.pdf
pw check e12
pw uncheck e12
pw snapshot
# search the snapshot for text or a regexp, returns matching nodes with surrounding context
pw find "Sign in"
pw find --regex "Sign (in|up)"
# wrap the regexp in slashes to add flags, e.g. /i for case-insensitive
pw find --regex "/sign (in|up)/i"
pw eval "document.title"
pw eval "el => el.textContent" e5
# get element id, class, or any attribute not visible in the snapshot
pw eval "el => el.id" e5
pw eval "el => el.getAttribute('data-testid')" e5
pw dialog-accept
pw dialog-accept "confirmation text"
pw dialog-dismiss
pw resize 1920 1080
pw close
```

### Navigation

```bash
pw go-back
pw go-forward
pw reload
```

### Keyboard

```bash
pw press Enter
pw press ArrowDown
pw keydown Shift
pw keyup Shift
```

### Mouse

```bash
pw mousemove 150 300
pw mousedown
pw mousedown right
pw mouseup
pw mouseup right
pw mousewheel 0 100
```

### Save as

```bash
pw screenshot
pw screenshot e5
pw screenshot --filename=page.png
pw screenshot --hires
pw pdf --filename=page.pdf
```

### Tabs

```bash
pw tab-list
pw tab-new
pw tab-new https://example.com/page
pw tab-close
pw tab-close 2
pw tab-select 0
```

### Storage

```bash
pw state-save
pw state-save auth.json
pw state-load auth.json

# Cookies
pw cookie-list
pw cookie-list --domain=example.com
pw cookie-get session_id
pw cookie-set session_id abc123
pw cookie-set session_id abc123 --domain=example.com --httpOnly --secure
pw cookie-delete session_id
pw cookie-clear

# LocalStorage
pw localstorage-list
pw localstorage-get theme
pw localstorage-set theme dark
pw localstorage-delete theme
pw localstorage-clear

# SessionStorage
pw sessionstorage-list
pw sessionstorage-get step
pw sessionstorage-set step 3
pw sessionstorage-delete step
pw sessionstorage-clear
```

### Network

```bash
pw route "**/*.jpg" --status=404
pw route "https://api.example.com/**" --body='{"mock": true}'
pw route-list
pw unroute "**/*.jpg"
pw unroute
```

### DevTools

```bash
pw console
pw console warning
pw requests
pw request 5
pw run-code "async page => await page.context().grantPermissions(['geolocation'])"
pw run-code --filename=script.js
pw tracing-start
pw tracing-stop
pw video-start video.webm
pw video-chapter "Chapter Title" --description="Details" --duration=2000
pw video-stop

# annotate each subsequent action (click, type, ...) with a callout naming the action and highlighting the target
pw video-show-actions --duration=600 --position=top-right
pw video-hide-actions

# launch the dashboard for UI review / design feedback — user annotates the page, you receive the annotated screenshot, snapshot, and notes
pw show --annotate

# generate a Playwright locator for an element from its ref or selector
pw generate-locator e5 --raw

# show a persistent highlight overlay for an element, optionally with a custom style
pw highlight e5
pw highlight e5 --style="outline: 3px dashed red"
# hide a single element highlight, or all page highlights when no target is given
pw highlight e5 --hide
pw highlight --hide
```

## Raw output

The global `--raw` option strips page status, generated code, and snapshot sections from the output, returning only the result value. Use it to pipe command output into other tools. Commands that don't produce output return nothing.

```bash
pw --raw eval "JSON.stringify(performance.timing)" | jq '.loadEventEnd - .navigationStart'
pw --raw eval "JSON.stringify([...document.querySelectorAll('a')].map(a => a.href))" > links.json
pw --raw snapshot > before.yml
pw click e5
pw --raw snapshot > after.yml
diff before.yml after.yml
TOKEN=$(pw --raw cookie-get session_id)
pw --raw localstorage-get theme
```

For structured output wrapping every reply as JSON, pass --json
```bash
pw list --json
```

## Open parameters
```bash
# Use specific browser when creating session
pw open --browser=chrome
pw open --browser=firefox
pw open --browser=webkit
pw open --browser=msedge

# Emulate a generic mobile device (Pixel 10 for Chromium, iPhone 17 for WebKit).
# Prefer this when a mobile layout is acceptable: mobile pages are usually
# lighter, so snapshots are smaller and cheaper.
pw open --mobile
pw open --device="iPhone 15"

# Use persistent profile (by default profile is in-memory)
pw open --persistent
# Use persistent profile with custom directory
pw open --profile=/path/to/profile

# Connect to browser via Playwright Extension
pw attach --extension=chrome

# Connect to a running Chrome or Edge by channel name
pw attach --cdp=chrome
pw attach --cdp=msedge

# Connect to a running browser via CDP endpoint
pw attach --cdp=http://localhost:9222

# Start with config file
pw open --config=my-config.json

# Close the browser
pw close
# Detach from an attached browser (leaves the external browser running)
pw -s=msedge detach
# Delete user data for the default session
pw delete-data
```

## URLs with `&` on Windows

On Windows, `cmd.exe` and PowerShell treat `&` as a command separator, so URLs with multiple query parameters get truncated before `pw` runs. Escape `&` with `^&` in `cmd.exe`, or use `--%` in PowerShell:

```batch
pw goto "https://example.com/?a=1^&b=2"
```

```powershell
pw --% goto "https://example.com/?a=1&b=2"
```

## Snapshots

After each command, pw provides a snapshot of the current browser state.

```bash
> pw goto https://example.com
### Page
- Page URL: https://example.com/
- Page Title: Example Domain
### Snapshot
[Snapshot](.pw/page-2026-02-14T19-22-42-679Z.yml)
```

You can also take a snapshot on demand using `pw snapshot` command. All the options below can be combined as needed.

```bash
# default - save to a file with timestamp-based name
pw snapshot

# save to file, use when snapshot is a part of the workflow result
pw snapshot --filename=after-click.yaml

# snapshot an element instead of the whole page
pw snapshot "#main"

# limit snapshot depth for efficiency, take a partial snapshot afterwards
pw snapshot --depth=4
pw snapshot e34

# include each element's bounding box as [box=x,y,width,height]
pw snapshot --boxes

# search a large snapshot instead of capturing it all — returns matching nodes
# with 3 lines of context around each match (like grep -C)
pw find "Add to cart"
pw find --regex "\\$[0-9]+\\.[0-9]{2}"
```

## Targeting elements

By default, use refs from the snapshot to interact with page elements.

```bash
# get snapshot with refs
pw snapshot

# interact using a ref
pw click e15
```

You can also use css selectors or Playwright locators.

```bash
# css selector
pw click "#main > button.submit"

# role locator
pw click "getByRole('button', { name: 'Submit' })"

# test id
pw click "getByTestId('submit-button')"
```

## Browser Sessions

```bash
# create new browser session named "mysession" with persistent profile
pw -s=mysession open example.com --persistent
# same with manually specified profile directory (use when requested explicitly)
pw -s=mysession open example.com --profile=/path/to/profile
pw -s=mysession click e6
pw -s=mysession close  # stop a named browser
pw -s=mysession delete-data  # delete user data for persistent session

pw list
# Close all browsers
pw close-all
# Forcefully kill all browser processes
pw kill-all
```

## Installation

If global `pw` command is not available, try a local version via `npx playwright cli`:

```bash
npx --no-install playwright --version
```

When local version is available, use `npx playwright cli` in all commands. Otherwise, install `pw` as a global command:

```bash
npm install -g @playwright/cli@latest
```

## Example: Form submission

```bash
pw open https://example.com/form
pw snapshot

pw fill e1 "user@example.com"
pw fill e2 "password123"
pw click e3
pw snapshot
pw close
```

## Example: Multi-tab workflow

```bash
pw open https://example.com
pw tab-new https://example.com/other
pw tab-list
pw tab-select 0
pw snapshot
pw close
```

## Example: Debugging with DevTools

```bash
pw open https://example.com
pw click e4
pw fill e7 "test"
pw console
pw requests
pw close
```

```bash
pw open https://example.com
pw tracing-start
pw click e4
pw fill e7 "test"
pw tracing-stop
pw close
```

## Example: Interactive session

Ask the user for UI review or design feedback. The user draws boxes on the live page and types comments; you receive the annotated screenshot, the snapshot of the marked region, and the user's notes. Use this whenever the user asks for "UI review", "design feedback", or to "ask the user what they think / want / mean":

```bash
pw open https://example.com
pw show --annotate
```

## Specific tasks

* **Running and Debugging Playwright tests** [references/playwright-tests.md](references/playwright-tests.md)
* **Request mocking** [references/request-mocking.md](references/request-mocking.md)
* **Running Playwright code** [references/running-code.md](references/running-code.md)
* **Browser session management** [references/session-management.md](references/session-management.md)
* **Storage state (cookies, localStorage)** [references/storage-state.md](references/storage-state.md)
* **Test generation (plan / generate / heal)** [references/test-generation.md](references/test-generation.md)
* **Tracing** [references/tracing.md](references/tracing.md)
* **Video recording** [references/video-recording.md](references/video-recording.md)
* **Inspecting element attributes** [references/element-attributes.md](references/element-attributes.md)
