# Security Summary

**Reviewed Files**: 15
**Issues Resolved**: 8

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Static File Path Confinement | `electron/main.cjs` | 52 | The local static server checked `filePath.startsWith(distDir)` without resolving paths or requiring a trailing path separator, allowing sibling-prefix directory access. | High | Fixed | Resolved `distDir` and target paths with `path.resolve` and enforced a trailing `path.sep` boundary check (`distPrefix`) plus null-byte rejection. |
| Malformed Request Crash & Method Guard | `electron/main.cjs` | 46 | Uncaught `decodeURIComponent` errors on malformed percent-encodings could crash the desktop main process, and non-read HTTP methods were accepted. | Medium | Fixed | Wrapped URI decoding in `try/catch` returning `400`, restricted methods to `GET`/`HEAD`, added `X-Content-Type-Options: nosniff`, and handled file stream errors. |
| Renderer Sandbox & Navigation Controls | `electron/main.cjs` | 88 | Renderer sandboxing was not explicitly enabled, `VITE_DEV_SERVER_URL` was loaded without local-host validation, and in-window navigation had no origin restriction. | Medium | Fixed | Enabled `sandbox: true`, validated `VITE_DEV_SERVER_URL` against `localhost`/`127.0.0.1`, parsed external links with `new URL`, and added a `will-navigate` origin guard. |
| CI Workflow Permissions & Unpinned Packages | `.github/workflows/build-windows-exe.yml` | 10, 28, 36 | The GitHub Actions workflow omitted least-privilege `permissions`, installed floating `latest` versions of `electron` and `electron-builder`, and used an outdated artifact name. | Medium | Fixed | Added `permissions: contents: read`, pinned `electron@35.1.5` and `electron-builder@25.1.8`, and updated the artifact name to `Populous-The-Gods-Are-Watching-Windows-EXE`. |
| Conflicting Electron Builder Configs | `electron-builder.json` | 1 | Two mismatched packaging configs existed (`electron-builder.json` and `electron-builder.yml`), with `electron-builder.json` missing `electronVersion`, `asar`, and `extraMetadata`. | Low | Fixed | Consolidated all production packaging settings into `electron-builder.json` and removed the duplicate `electron-builder.yml`. |
| Cross-Platform Build Scripts | `package.json` | 11 | `clean` used Unix-only `rm -rf`, which fails on Windows shells, and `desktop:dev` / `build:win` did not invoke Electron tooling via `npx`. | Low | Fixed | Replaced `clean` with a cross-platform Node `fs.rmSync` script and updated `desktop:dev` / `build:win` to use `npx`. |
| Personal Path Disclosure & Buffer Offset Bug | `extract_level_scripts.cjs`, `compute_fine_offsets.cjs` | 11, 32 | `extract_level_scripts.cjs` contained a hardcoded personal Windows user path, and `compute_fine_offsets.cjs` sliced from offset `0` of Node's shared buffer pool instead of `b.byteOffset` while missing file/land guards. | Medium | Fixed | Replaced the personal path with a portable default, fixed the `b.byteOffset` slice, and added file-existence, buffer-length, zero-land, and integer-env checks across all 5 level conversion scripts. |
| Unreferenced Temporary Scripts | `door_tmp.mjs`, `inspect_tmp.mjs`, `measure_tmp.mjs`, `png_tmp.cjs`, `topview_tmp.mjs` | 1 | Five leftover temporary inspection scripts remained in the repository root with unvalidated CLI path joins and incomplete PNG channel handling. | Low | Fixed | Removed all five unused temporary scripts from the workspace root. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Dependency Security | `bun.lock`, `package.json` | Verified via `bun audit` across 359 packages with 0 reported vulnerabilities. |
| Preload Isolation | `electron/preload.cjs` | Uses `contextBridge.exposeInMainWorld` to expose only a static `{ isDesktop, platform }` object with no Node APIs leaked to the renderer. |
| Download Serving Headers | `vite.config.ts` | Applies `X-Content-Type-Options: nosniff`, `Cache-Control: no-store`, and `Content-Disposition: attachment` on `/downloads/`. |

## PoC Verification

### Static File Path Confinement in Desktop Server

#### Summary
| Field | Value |
|---|---|
| Issue Type | Path Traversal Prefix Bypass & Malformed URI Handling |
| Impact | High |
| Affected File | `electron/main.cjs:96-114` |
| Test Scenario | `GET /../dist-secret/config.json` and `GET /%E0%A4%A` sent to `127.0.0.1:<port>` |

#### How It Was Fixed
The static file server resolves `distDir` upfront, strips leading slashes, resolves the requested path against `resolvedDist`, and verifies that the result either equals `resolvedDist` or starts with `resolvedDist + path.sep` before any filesystem read occurs. Malformed percent-encodings and null bytes are rejected immediately with `400 Bad Request`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `GET /%E0%A4%A` arrives at `startStaticServer` (`electron/main.cjs:79`) | `decodeURIComponent` throws inside `try/catch` (`line 89`), returning `400 Bad Request` without crashing |
| 2 | `GET /../dist-secret/config.json` passes URI decode and null-byte check (`line 96`) | `path.resolve(resolvedDist, '../dist-secret/config.json')` resolves to `<root>/dist-secret/config.json` |
| 3 | Boundary check runs (`line 105`): `!filePath.startsWith(distPrefix)` where `distPrefix` ends with `/` or `\` | Check fails because `<root>/dist-secret/...` does not start with `<root>/dist/` -> returns `403 Forbidden` (**Handled Safely**) |

#### Conclusion
**Fix Verified** - Neither malformed URIs nor sibling-directory prefix paths can crash the desktop server or escape `dist/`.

### Renderer Navigation & Unvalidated Dev Server URL

#### Summary
| Field | Value |
|---|---|
| Issue Type | Untrusted Window Navigation & Dev URL Injection |
| Impact | Medium |
| Affected File | `electron/main.cjs:53-68, 179-192` |
| Test Scenario | `VITE_DEV_SERVER_URL=https://evil.example` and in-window navigation to `file:///C:/Windows/win.ini` |

#### How It Was Fixed
`resolveValidatedDevUrl` only permits `http:`/`https:` URLs targeting `localhost` or `127.0.0.1`, falling back to the bundled local static server otherwise. The `will-navigate` listener blocks any navigation outside the local app origin, denying non-HTTPS schemes completely.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `VITE_DEV_SERVER_URL=https://evil.example` enters `resolveValidatedDevUrl` (`electron/main.cjs:53`) | `ALLOWED_LOCAL_DEV_HOSTS.has('evil.example')` returns `false`, so `devUrl` is `null` and the local `dist` server is used |
| 2 | Renderer triggers navigation to `file:///C:/Windows/win.ini` (`line 180`) | `parsed.origin !== allowedOrigin` triggers `event.preventDefault()` |
| 3 | External handoff check (`line 186`): `parsed.protocol === 'https:'` | Returns `false` for `file:` -> navigation is completely blocked (**Handled Safely**) |

#### Conclusion
**Fix Verified** - The Electron window can only load its local origin and safely hands off valid `https:` links to the system browser.
