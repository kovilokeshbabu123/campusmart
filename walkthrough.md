# Security Summary

**Reviewed Files**: 35
**Issues Resolved**: 7

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Hardcoded Client Passcode | `src/components/MarketplacePreview.tsx` | 969 | The Vendor Verification Desk checked a static passcode directly inside browser code, allowing anyone inspecting page source to unlock order verification. | High | Fixed | Replaced the client check with `StaffPasscodeGate` backed by server verification (`POST /api/vendor/verify` & one-time `POST /api/vendor/setup`), `scrypt` / `timingSafeEqual`, and a signed in-memory `vendor` Bearer token. |
| Unauthenticated Circular Publishing & Deletion | `server.ts` | 445 | Any visitor could call `POST /api/meetings` or `DELETE /api/meetings/:id` without staff authorization or strict circular ID validation. | High | Fixed | Required a server-signed `vendor` role token on `POST` and `DELETE /api/meetings`, separated `student` and `vendor` session roles, and enforced `isValidMeetingId` (`^mtg-[a-zA-Z0-9_-]{2,64}$`). |
| Unthrottled Auth, Staff & SMS Endpoints | `server.ts` | 273 | Login, signup, staff passcode verification, meeting write routes, and SMS dispatch had no request throttling against automated brute-force or credit-drain floods. | High | Fixed | Added sliding-window per-IP rate limiters (`createRateLimiter`) returning HTTP `429` with `Retry-After` headers, and gated live carrier SMS dispatch behind student or staff authentication. |
| Unsafe Image Uploads (SVG Script Risk) | `src/components/SellItemPanel.tsx` | 117 | Photo uploads accepted generic image types without blocking SVG XML files or validating data URL headers and payload sizes in shared validators. | Medium | Fixed | Restricted file pickers and runtime checks (`isSafeUploadedImageDataUrl`) to base64 PNG, JPEG, WEBP, and GIF images under 500 KB (700,000 data-URL characters) in both client uploaders and `src/video/timeline.ts` validators. |
| Unchecked Study Resource & Notification Links | `src/components/CampusCommunitySection.tsx` | 1189 | Shared study resource links and service-worker notification click URLs needed strict scheme, private-network, and section-hash checks. | Medium | Fixed | Added `sanitizeHttpUrl` to allow only public `http://`/`https://` links (blocking script schemes, embedded credentials, and loopback/private/metadata IPs) and restricted `public/sw-notifications.js` click targets to an allowlist of known section hashes. |
| Missing HTTP Hardening & Payload Key Checks | `server.ts` | 248 | Express exposed `X-Powered-By`, omitted defensive response headers, and parsed JSON bodies without rejecting dangerous prototype-manipulation keys (`__proto__`, `constructor`, `prototype`). | Medium | Fixed | Disabled `x-powered-by`, added `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, and `Cross-Origin-Opener-Policy` headers (preserving AI Studio iframe compatibility), and blocked dangerous keys via `hasDangerousObjectKeys` (`400`). |
| Firestore Profile Email Binding | `firestore.rules` | 73 | Student profile rules verified ownership by `uid` and field schemas, without explicitly locking the stored `email` field to the signed-in account's verified token email. | Low | Fixed | Added `(!('email' in request.auth.token) || data.email == request.auth.token.email)` to `isValidStudentProfile` and deployed updated security rules to Firebase. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Passwords & Staff Passcode Hashing | `server.ts` | Student passwords and claimed staff passcodes are salted with 16 random bytes and hashed using `crypto.scryptSync` with constant-time `crypto.timingSafeEqual` verification; files under `.data/` are written with `0o700` directory and `0o600` file permissions. |
| Role-Isolated Signed Sessions | `server.ts` | HMAC-SHA256 tokens embed explicit `{ sub, role: 'student' | 'vendor', exp }` claims so student tokens cannot access staff/vendor circular publishing or deletion endpoints. |
| API Secrets & Carrier Keys | `.env.example`, `server.ts` | `VENDOR_DESK_PASSCODE`, `FAST2SMS_API_KEY`, `TWILIO_*`, and `SESSION_SECRET` live only in server `process.env` and are never bundled into browser assets. |
| Firestore Default-Deny & RBAC | `firestore.rules` | Global `allow read, write: if false;` safety net with strict field allowlists, server-timestamp checks, and `role == 'student'` self-signup enforcement so users cannot grant themselves admin roles. |
| Dependency Security Audit | `package.json` | Ran `bun audit`; zero direct runtime vulnerabilities were flagged (10 reported advisories are isolated to transitive build/SDK sub-packages `@grpc/grpc-js`, `cross-spawn`, `glob`, `minimatch`, and `terser`). |

---

## PoC Verification

### Staff & Vendor Passcode Bypass and Brute-Force Protection

#### Summary
| Field | Value |
|---|---|
| Issue Type | Client-Side Secret Bypass & Missing Brute-Force Throttling |
| Impact | High |
| Affected File | `src/components/MarketplacePreview.tsx:969` & `server.ts:378` |
| Test Scenario | Direct source inspection for a static passcode (`2026`) and 11 rapid `POST /api/vendor/verify` guesses from a single IP. |

#### How It Was Fixed
Removed the hardcoded passcode from the browser bundle and moved verification to `/api/vendor/setup` (one-time claim) and `/api/vendor/verify` using salted `scrypt` / constant-time SHA-256 comparison, issuing an in-memory `vendor` Bearer token protected by a 10-attempt/15-minute rate limiter.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Client opens Vendor Desk or Meeting Circular form (`src/components/MarketplacePreview.tsx:971`, `src/components/MeetingNotificationsSection.tsx:328`) | Renders `StaffPasscodeGate` with no embedded passcode or hint in client JS |
| 2 | Repeated wrong passcode guesses arrive at `POST /api/vendor/verify` (`server.ts:379`) | `vendorLimiter.consume` tracks sliding timestamps per client IP |
| 3 | Request 11 within 15 minutes fails `limit.allowed` at `server.ts:380` | **Handled Safely** — returns HTTP `429` with `Retry-After` header |

#### Conclusion
**Fix Verified** - No staff passcode exists in client code, and automated guessing is blocked server-side with `429` throttling.

---

### Unauthenticated Official Circular Modification & Malformed IDs

#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Role Authorization & Unvalidated Route Parameter |
| Impact | High |
| Affected File | `server.ts:445` & `server.ts:498` |
| Test Scenario | Unauthenticated `POST /api/meetings`, student-role Bearer token passed to `POST /api/meetings`, and `DELETE /api/meetings/..%2Fetc%2Fpasswd`. |

#### How It Was Fixed
Gated both `POST /api/meetings` and `DELETE /api/meetings/:id` behind `extractBearerVendor(req)` (which rejects missing or `student`-role tokens with HTTP `401`) and validated `:id` with `isValidMeetingId` before reading or mutating the circulars store.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Request reaches `POST /api/meetings` or `DELETE /api/meetings/:id` (`server.ts:445`, `490`) | `extractBearerVendor` inspects HMAC signature, expiration, and `role === 'vendor'` |
| 2 | Anonymous or student token fails check at `server.ts:445` / `490` | Returns HTTP `401` immediately before parsing circular data |
| 3 | Authenticated request with `../etc/passwd` reaches `isValidMeetingId(targetId)` (`server.ts:499`, `src/video/timeline.ts:807`) | **Handled Safely** — regex rejects invalid format and returns HTTP `400` |

#### Conclusion
**Fix Verified** - Only verified staff sessions with a valid `mtg-*` identifier can publish or delete official HOD and Principal circulars.

---

### SVG Upload Script Injection & Local/Metadata URLs

#### Summary
| Field | Value |
|---|---|
| Issue Type | Unsafe File Upload MIME Type & Internal/Script URL Link Injection |
| Impact | Medium |
| Affected File | `src/video/timeline.ts:762` & `src/video/timeline.ts:771` |
| Test Scenario | Submitting `data:image/svg+xml;base64,PHN2ZyBvbmxvYWQ9ImFsZXJ0KDEpIi8+` as an item/ID photo and `http://169.254.169.254/latest/meta-data/` or `javascript:alert(1)` as a Study Note link. |

#### How It Was Fixed
Added `isSafeUploadedImageDataUrl` to allow only raster base64 image data URLs under 500 KB, and `sanitizeHttpUrl` to restrict links to public `http:`/`https:` targets without embedded credentials or local/private IP hosts.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Upload reaches `SellItemPanel.tsx:118` / `StudentIdCardPanel.tsx:151` or `validateAndCreateListing` / `validateAndRegisterStudent` (`timeline.ts:867`, `1012`) | `isSafeUploadedImageDataUrl` rejects `image/svg+xml` and oversized blobs |
| 2 | Note URL reaches `validateAndCreateStudyNote` (`timeline.ts:1717`) and render guard (`CampusCommunitySection.tsx:1189`) | `sanitizeHttpUrl` checks protocol, credentials, and host allowlist |
| 3 | `javascript:` or `169.254.169.254` fails `timeline.ts:780` / `794` | **Handled Safely** — returns validation error and refuses to render href |

#### Conclusion
**Fix Verified** - Active SVG payloads, script URIs, and local/cloud-metadata URLs are blocked at both entry validation and render boundaries.

---

### Prototype-Pollution Payload Keys & Missing Defensive Headers

#### Summary
| Field | Value |
|---|---|
| Issue Type | Prototype Key Injection & Weak HTTP Response Headers |
| Impact | Medium |
| Affected File | `server.ts:249` & `server.ts:261` |
| Test Scenario | Sending `{"__proto__":{"polluted":true}}` to `/api/vendor/verify` and inspecting headers on `GET /api/health`. |

#### How It Was Fixed
Added middleware immediately after `express.json` to inspect parsed payloads recursively via `hasDangerousObjectKeys` and reject `__proto__`, `constructor`, or `prototype` keys with HTTP `400`, alongside setting strict response headers and disabling `X-Powered-By`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Request with `"__proto__"` is parsed by `express.json` (`server.ts:259`) | Enters payload inspection middleware (`server.ts:261`) |
| 2 | `hasDangerousObjectKeys(req.body)` checks object keys (`server.ts:55`) | Matches forbidden key `'__proto__'` and returns `true` |
| 3 | Handler rejects request at `server.ts:263` before reaching route handlers | **Handled Safely** — returns HTTP `400` and omits `X-Powered-By` |

#### Conclusion
**Fix Verified** - Reserved prototype property names are rejected before route logic runs, and all responses include hardened browser security headers.
