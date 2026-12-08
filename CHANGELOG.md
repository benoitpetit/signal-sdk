# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.3.0] - 2026-12-08

### Added

- Accept 32-hex ACIs for accounts, recipients and recovery registration.
- Add `quote.groupId` for private replies to messages in groups (`quoteGroupId` on the wire).
- Preserve `isUnidentifiedSender` on received messages.

### Changed

- Bundle signal-cli v0.14.11, including the SSE startup replay, typing-indicator setting,
  self-username, SQLite transaction, message-cache and last-resort Kyber pre-key fixes.
- Validate mention and text-style ranges against the message body, reject non-32-bit
  mention/style/sticker numbers, and cap poll questions at 200 non-blank characters.
- Scope the HTTP SSE stream to the configured account.

### Fixed

- Send stickers to signal-cli in its `packId:stickerId` wire format instead of an object.
- Expose the quote `groupId` and `textStyles` fields in the received-message types.

## [0.2.9] - 2026-11-08

### Added

- Add custom timestamps to JSON-RPC message sends, TLS-proxy configuration for SDK-started signal-cli processes,
  and typed profile badges from `listContacts`.

### Changed

- Bundle signal-cli v0.14.10, including upstream receive, synced-edit attachment,
  PNI group-invitation, native-image, attachment-dimension, and sender-key fixes.

## [0.2.8] - 2026-10-07

### Added - signal-cli v0.14.9 Compatibility

- Added `attachmentDimensions` and `attachmentBlurhash` to `SendMessageOptions`:
  positional per-attachment displayed dimensions (`'WIDTHxHEIGHT'`) and BlurHashes,
  with `''` to skip one. Both are validated client-side and forwarded under the
  exact upstream JSON-RPC parameter names.
- Added `registerWithRecoveryKey(aci, recoveryKey, options)` to recover an existing
  account with the Account Key and Recovery Key shown by Signal Android, including
  optional `--totp` and `--reregister` flags. Accepts the ACI as a UUID or 32
  hexadecimal characters; runs the signal-cli CLI directly, as upstream excludes
  `register` from the JSON-RPC interface.
- Added `AttachmentError`, thrown when signal-cli cannot prepare or upload one of a
  message's attachments. Since v0.14.9 such failures abort the send before anything
  is delivered.

### Changed

- Updated the bundled installer to signal-cli v0.14.9.
- HTTP event streams now send `Last-Event-ID` when resuming: signal-cli v0.14.9 tags
  each `/api/v1/events` event with an id and buffers the last 1000, so a reconnect
  without the header replays the whole buffer as duplicate messages. `id:` frames are
  captured, keep-alive comment frames stay ignored, and an explicit `disconnect()`
  clears the remembered id.

## [0.2.7] - 2026-09-22

### Added

- Added an object-based `SignalCli` constructor configuration while preserving
  all existing positional constructor forms.
- Added actionable `signal-cli` diagnostics and process exit codes to device
  linking failures.
- Added focused test commands and reorganized the test suite under `src/tests/`.

### Changed

- Updated the installer to refresh a stale bundled signal-cli binary instead
  of skipping installation whenever a binary already exists.
- Updated the README, API reference, troubleshooting guide and maintenance
  documentation with current coverage and upstream compatibility notes.

### Fixed

- Preserved the original stderr diagnostic for native startup failures such as
  temporary-directory quota exhaustion.
- Documented the known signal-cli v0.14.8 `listDevices` JNI regression and the
  SDK request-timeout behavior around it.

## [0.2.6] - 2026-09-14

### Added - signal-cli v0.14.8 Compatibility

- Added `sendStory()` (v0.14.6+) for attachment stories posted to My Story or a group.
- Added `terminateGroup()` (v0.14.8+) for group administrators.
- Added `Attachment.isVoiceNote` to match received JSON-RPC attachment payloads.

### Changed

- Updated the bundled installer to signal-cli v0.14.8 and Java 25 on every JVM platform.
- Aligned group-update JSON-RPC parameter names and permission values with signal-cli.
- Updated production dependencies to axios 1.20.0, tar 7.5.22, and uuid 11.1.1.

### Fixed

- Manual account disconnect now always cancels a pending reconnect.
- Image downloads enforce their 25 MB limit while streaming and reject local/private literal addresses.
- Logger context now participates in sensitive-data redaction.

## [0.2.5] - 2026-05-25

### Added - signal-cli v0.14.4 Compatibility

#### FEAT-21: notifySelf Flag for Send

- Added `notifySelf?: boolean` to `SendMessageOptions` and `JsonRpcSendParams`
- When enabled, sends a non-sync message even when self is part of recipients/groups
- Wired through `MessageManager.sendMessage()` to the JSON-RPC `send` method

#### FEAT-22: Sticker Support in sendMessage()

- `MessageManager.sendMessage()` now properly routes the `sticker` option to JSON-RPC params
- Previously, stickers defined in `SendMessageOptions` were silently ignored

### Changed

#### Installer Updated to signal-cli v0.14.4

- `scripts/install.js` now downloads signal-cli v0.14.4 (was v0.14.2)
- Updated Java requirement note from JDK 21+ to JDK 25+

### Compatibility

- Updated for signal-cli v0.14.4 compatibility
- Full feature coverage for v0.14.0 through v0.14.4 JSON-RPC methods
- Updated package version to 0.2.5

## [0.2.4] - 2026-04-23

### Added - signal-cli v0.14.3 Compatibility

#### FEAT-16: CAPTCHA Rejection Error Handling

- Added `CaptchaRejectedError` class for distinct handling of exit code 6
- Error is thrown when signal-cli returns CAPTCHA rejection without retrying
- Added `CaptchaRejectedError` to exports in `index.ts`

#### FEAT-17: Retry-After Header Support

- Updated `withRetry()` to respect server `Retry-After` header for rate limit errors
- Added optional `retryAfterMs` parameter to `onRetry` callback
- Updated retry logic to use server-specified delay when available
- Rate limit errors (exit code 5) are now retried with proper backoff

#### FEAT-18: Username Validation

- Added `validateUsername()` function for proper `u:username.format` validation
- Updated `validateRecipient()` to use the new username validator
- Supports Signal usernames with format `u:username.000`

#### FEAT-19: Trust Identity with Verification

- Added `trustIdentityWithVerification()` method in `ContactManager`
- Provides explicit method for trusting identity with verified safety number

#### FEAT-20: Enhanced Call Event Handling

- Improved `emitDetailedEvents()` for better call state detection
- Added `callEnded` event for ended/declined/missed calls
- Added `callConnected` event for connected calls
- Better type inference for call direction and state

### Changed

#### Documentation Updates

- Updated test count badge: 548 → 571 passing tests
- Test suites: 24 → 25
- Added Error Codes section in troubleshooting guide
- Updated robust-infrastructure.md with new error types and retry behavior

### Compatibility

- Updated for signal-cli v0.14.3 compatibility
- 571 passing unit and integration tests
- No breaking changes

### Documentation Fixes

- Fixed Java version requirement (21, not 25)
- Fixed maxConcurrentRequests default value (5, not 10)
- Added trustNewIdentities to config documentation
- Removed logFile (not implemented)
- Added missing Voice Calling methods to API reference
- Fixed trustIdentity signature
- Added isStory parameter to sendReaction
- Added trustAllKnownKeys to API reference
- Added 'on-connection' to receiveMode options
- Updated test statistics (571 tests, 25 suites)

## [0.2.2] - 2026-04-06

### Added - signal-cli v0.14.2 Compatibility

#### FEAT-13: Poll Option Length Validation (v0.14.2)

- Enforced poll option length validation (1-100 characters) in `sendPollCreate()`
- Options shorter than 1 character or longer than 100 characters now throw `MessageError`
- Aligns with signal-cli v0.14.2's server-side validation

#### FEAT-14: Voice Note Support (v0.14.2)

- Added `voiceNote?: boolean` option to `SendMessageOptions` interface
- When enabled, attachments are marked as voice notes and displayed accordingly in Signal clients
- Example usage: `sendMessage(recipient, '', { attachments: ['/path/audio.ogg'], voiceNote: true })`

#### FEAT-15: Voice/Video Calling Support (v0.14.2)

- **New Methods:**
    - `startCall({ recipient, video? })` - Start an outgoing voice or video call
    - `acceptCall({ callId })` - Accept an incoming call
    - `hangUpCall({ callId })` - Hang up an active call
    - `sendCallRelayCandidates({ callId, candidates })` - Send ICE candidates for WebRTC
- **New Event:**
    - `'call'` event emitted when receiving call messages
- **New Interfaces:**
    - `StartCallOptions`, `AcceptCallOptions`, `HangUpCallOptions`
    - `SendCallRelayCandidatesOptions`, `CallRelayCandidate`, `CallInfo`, `CallEvent`

### Compatibility

- Updated for signal-cli v0.14.2 compatibility
- 594 passing unit and integration tests (23 new tests for v0.14.2)

## [0.1.8] - 2026-03-12

### Fixed - Critical Bugs

#### BUG-01: updateProfile() Parameter Fix

- **Breaking Change**: Renamed `name` parameter to `givenName` in `updateProfile()` to match signal-cli JSON-RPC specification
- signal-cli expects `givenName` and `familyName`, not `name`
- Previous implementation was silently failing as signal-cli doesn't recognize the `name` parameter

#### BUG-02: Duplicate ReceiveOptions Interface

- Removed duplicate `ReceiveOptions` interface declaration from `interfaces.ts`
- Removed unsupported `since?: number` field (not recognized by signal-cli)

#### BUG-03: Reconnection Options Preservation

- Fixed auto-reconnection in `handleProcessClose()` to preserve JSON-RPC options
- Now correctly passes `this.jsonRpcStartOptions` to `connect()` during reconnection
- Previously, reconnection would lose all flags (`ignoreAttachments`, `ignoreAvatars`, etc.)

#### PROB-04: trustIdentity() Parameter Fix

- **Breaking Change**: Fixed `trustIdentity()` to use `verifiedSafetyNumber` instead of `safetyNumber` + `verified`
- Removed `verified` parameter as signal-cli doesn't have a `--verified` flag
- Now matches signal-cli's expected parameter format

#### PROB-06: listContacts() Options Support

- `listContacts()` now accepts optional `ListContactsOptions` parameter
- Supports: `detailed`, `blocked`, `allRecipients`, `name`, `recipients`, `internal`

#### PROB-07: parseEnvelope() Text Attachment Support

- Added support for `textAttachment` in `parseEnvelope()` (v0.14.0+)
- Long messages are now correctly parsed from `data.textAttachment.text`

#### PROB-08: AccountConfiguration Cleanup

- Removed unsupported fields from `AccountConfiguration` interface:
    - `keepMutedChatsArchived`
    - `universalExpireTimer`
    - `phoneNumberSharingMode`
    - `phoneNumberDiscoverability`
- signal-cli only supports: `readReceipts`, `unidentifiedDeliveryIndicators`, `typingIndicators`, `linkPreviews`

### Added - New Features

#### FEAT-09: isArchived Field

- Added `isArchived?: boolean` to `GroupInfo` interface (v0.14.1+)
- Added `isArchived?: boolean` to `Contact` interface for consistency

#### FEAT-10: quitGroup() Delete Option

- `quitGroup()` now accepts optional `options?: { delete?: boolean }` parameter
- When `delete: true`, local group data is also deleted when quitting

#### FEAT-11: Pin/Unpin Events

- Added `'pin'` event emission in `emitDetailedEvents()` for message pinning
- Event is triggered when `envelope.dataMessage.pinnedMessageTimestamps` is present
- Added `pinnedMessageTimestamps?: number[]` to `Message` interface

#### FEAT-12: Register Reregister Option

- `register()` now accepts optional `reregister?: boolean` parameter
- Allows forcing re-registration of an already registered number

### Changed

#### GroupInfo Interface Unification (MINOR-17)

- **Breaking Change**: `GroupInfo` members now use `string[]` instead of `Address[]`
- Fields affected: `members`, `pendingMembers`, `requestingMembers`, `admins`, `banned`
- The `Address` interface is deprecated and will be removed in a future version
- This aligns `GroupInfo` with the actual signal-cli JSON-RPC response format

#### Updated Dependencies

- signal-cli version bumped to 0.14.1 in `install.js`
- Updated Java requirement from JDK 17+ to JDK 25+ in documentation

#### Documentation Updates

- Added clear documentation about `sendMessageWithProgress()` simulated progress
- Documented that progress callback provides artificial progress (0-100 in steps of 10)
- Real-time upload progress is not available via JSON-RPC

### Deprecated

#### StoryOptions Interface (FEAT-13)

- Marked `StoryOptions` interface as `@deprecated`
- No `sendStory()` method is currently implemented
- Interface kept for potential future implementation

### Additional Fixes (Post-analysis)

- **JsonRpcStartOptions**: Added `'on-connection'` value for `receiveMode`
- **quitGroup()**: Added `admins?: string[]` option to designate new admins before quitting (required when user is the only admin)
- **ContactManager**: Added `trustAllKnownKeys()` method for testing purposes
- **GroupUpdateOptions**: Added `linkState`, `memberLabelEmoji`, and `memberLabel` options
- **PinMessageOptions**: Added `story?: boolean` option

### Compatibility

- Updated for signal-cli v0.14.1 compatibility
- 468 passing unit and integration tests
- **Note**: This release contains breaking changes for `updateProfile()` and `trustIdentity()`

## [0.1.3] - 2026-01-31

### Added - Full Feature Parity with signal-cli v0.13.23

#### Story Interactions

- Support for story reactions in `sendReaction()` via the `isStory` parameter
- Updated `JsonRpcReactionParams` with `story` field support

#### Enhanced Link Previews

- Added comprehensive link preview fields to `sendMessage()`: `previewTitle`, `previewDescription`, and `previewImage`
- Allows manual specification of link preview metadata for better control

#### Advanced Contact Management

- Expanded `updateContact()` with support for multiple new fields:
    - `givenName` and `familyName`
    - `nickGivenName` and `nickFamilyName`
    - `note` (contact notes)
    - `expiration` (disappearing messages timer per contact)

#### Profile Management Improvements

- Updated `updateProfile()` with new options:
    - `familyName` support
    - `mobileCoinAddress` for Signal payments
    - `removeAvatar` flag for easier profile management

### Changed

- Improved type definitions in `interfaces.ts` to reflect the latest signal-cli JSON-RPC specifications
- Refactored `ContactManager.updateContact()` to use a more flexible parameter structure
- Updated `MessageManager.sendMessage()` to handle full link preview metadata

### Compatibility

- Achieves 100% parameter coverage for core signal-cli v0.13.23 JSON-RPC methods
- Fully backward compatible with version 0.1.2
- Verified with 393 passing unit and integration tests

## [0.1.2] - 2026-01-26

### Added - signal-cli v0.13.23 Compatibility

#### Device Management Enhancement

- `updateDevice()` - Update linked device names (new in signal-cli v0.13.23)
- New interface `UpdateDeviceOptions` with `deviceId` and `deviceName` parameters
