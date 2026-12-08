# signal-cli Compatibility

This document compares the `signal-sdk` TypeScript facade with the commands and
JSON-RPC methods exposed by signal-cli. The reference is the upstream
`AsamK/signal-cli` repository and its manuals, checked on December 8, 2026,
against v0.14.11.

## Supported Features

| signal-cli domain | SDK API | Status |
| --- | --- | --- |
| Message sending, attachments, quotes, mentions, styles, stickers, expiring messages and custom timestamps | `sendMessage`, `sendMessageWithProgress` | Covered; custom timestamps supported (v0.14.10+), attachment dimensions and BlurHashes supported (v0.14.9+), body-range/int32 validation and the `packId:stickerId` wire format supported (v0.14.11+) |
| Reactions, typing indicators, remote deletion and receipts | `sendReaction`, `sendTyping`, `remoteDeleteMessage`, `sendReceipt` | Covered |
| Receiving and polling | `receive`, `connect`, `message`, `typing`, `receipt`, `story` events | Covered; v0.14.11 `isUnidentifiedSender`, quote `groupId` and quote `textStyles` are typed |
| Stories, deletion and pinned-message management | `sendStory`, `deleteStory`, `pinMessage`, `unpinMessage` | Covered |
| Groups: creation, updates, members, administrators, bans, links, expiration and leaving | `createGroup`, `updateGroup`, `listGroups`, `joinGroup`, `quitGroup`, `terminateGroup` | Covered |
| Contacts, registration status, blocking, removal and identities | `listContacts`, `updateContact`, `getUserStatus`, `block`, `unblock`, `listIdentities`, `trustIdentity` | Covered; v0.14.10 profile badge payloads are typed on contacts |
| Profiles and avatars | `updateProfile`, `getAvatar`, profile helpers | Covered |
| Accounts, registration, verification, PIN, number changes and configuration | `register`, `verify`, `setPin`, `removePin`, `startChangeNumber`, `finishChangeNumber` | Covered |
| Linked devices and QR-code linking | `listDevices`, `addDevice`, `removeDevice`, `updateDevice`, `deviceLink`, `link`, `startLink`, `finishLink` | Covered; `listDevices` has an upstream v0.14.8 regression |
| Sticker packs and media downloads | `listStickerPacks`, `addStickerPack`, `uploadStickerPack`, `getSticker`, `getAttachment` | Covered |
| Synchronization and message requests | `sendSyncRequest`, `sendContacts`, `sendMessageRequestResponse` | Covered |
| Payments and rate-limit challenges | `sendPaymentNotification`, `submitRateLimitChallenge` | Covered for individual recipients |
| Calls | `startCall`, `acceptCall`, `hangUpCall`, `sendCallRelayCandidates`, `listCalls`, `rejectCall` | Covered |
| HTTP daemon events | `daemonMode: 'http'`, automatic `/api/v1/events` consumption | Covered; the stream is account-scoped when the SDK instance is bound to one account (v0.14.11+) |
| TLS proxy for SDK-spawned signal-cli processes | `SignalCliConfig.tlsProxy` | Covered; external daemons must be configured separately |

Upstream responses that exist in multiple shapes are normalized by the
managers. Account, status, identity, group and device lists are converted to
the public SDK interfaces, keeping version differences out of application code.

Since v0.14.11, a disabled `typingIndicators` account setting makes
`sendTyping()` a server-side no-op that resolves without sending; the SDK does
not duplicate the account setting. Poll questions are limited to 200 non-blank
UTF-16 code units, and scalar JSON-RPC parameters still accept a one-entry list
upstream without any SDK change. The bundled binary also carries the v0.14.11
last-resort Kyber pre-key, SQLite transaction, message-cache, self-username and
uncaught-exception fixes.

`listAccounts()` uses the ACI when a local account has no phone number.
`listAccountsDetailed()` preserves `number: null` and exposes `aci`, matching
signal-cli. Numberless accounts (v0.14.9+) are selected by their ACI, which
signal-cli and the SDK's account/recipient validators accept as a UUID or 32
hexadecimal characters (v0.14.11). `finishLink()` maps
directly onto upstream and returns `number: null` plus the `aci` for a numberless
account.

`register()` and `verify()` run the signal-cli commands directly because the
upstream JSON-RPC manual excludes those commands. `link()` follows the same
direct CLI path, while `startLink()` and `finishLink()` use the documented
multi-account JSON-RPC flow. `registerWithRecoveryKey()` (v0.14.9+) recovers an
existing account from its Account Key and Recovery Key over the direct CLI path
for the same reason, including the TOTP second step.

## Known Gaps

- The SDK provides JSON-RPC over stdin/stdout, Unix sockets, TCP and HTTP. The
  native D-Bus transport is not exposed as a dedicated transport. HTTP mode
  consumes signal-cli's `/api/v1/events` SSE stream automatically and retries
  the stream when `autoReconnect` is enabled. When the instance is bound to one
  account, the stream URL carries `account=` so a multi-account daemon only
  sends that account's events (v0.14.11+). Reconnects resume with the
  `Last-Event-ID` of the last received event (supported since v0.14.9), so only
  events missed while disconnected are replayed; the daemon also keeps events
  received from startup, and an unknown id from an earlier daemon run replays
  the kept buffer. A first connection without the header intentionally receives
  no history. The keep-alive interval is a daemon-side
  `--sse-keepalive-interval` option and the SDK does not change it.
- `sendMessageWithProgress()` reports simulated progress because JSON-RPC does
  not provide real-time attachment upload progress.
- Upstream payment notifications accept an individual recipient. The SDK
  therefore rejects group identifiers explicitly.
- `receiveMessages()` and `startDaemon()` remain deprecated aliases, but they
  delegate to the modern path instead of returning an empty result.
- `signal-cli` v0.14.8 can panic inside libsignal while handling `listDevices`
  on native Linux builds. The SDK cannot work around that upstream failure, but
  its configurable RPC timeout prevents the request from waiting forever. See
  [upstream issue #2119](https://github.com/AsamK/signal-cli/issues/2119).

## D-Bus decision

D-Bus can add value for a Linux desktop or systemd integration that already
depends on a session or system bus. It exposes native signals for received
messages, sync messages and receipts, and provides an object-oriented API for
some account, device and group operations.

It is intentionally not part of the core SDK at this time. The upstream
interface is marked experimental, is Linux-specific, and uses D-Bus-specific
types such as object paths, structs and byte arrays for group identifiers.
Supporting it in the core would duplicate the JSON-RPC managers and add a
second lifecycle and event-mapping surface to maintain. The existing JSON-RPC
transports are cross-platform and cover the supported SDK feature set.

If a real Linux desktop or systemd use case appears, the maintainable path is
an optional adapter package with an explicit D-Bus dependency, Linux-only
contract tests, and conversions into the existing manager interfaces. This
keeps the default SDK small without closing the door on D-Bus integration.

## Upstream Update Checklist

1. Check JSON-RPC field names before changing a public interface. For example,
   verification uses `verificationCode`, groups use `id`, and devices use
   `createdTimestamp`/`lastSeenTimestamp`.
2. Add a contract test for the upstream response and a compatibility test for
   any still-supported legacy shape.
3. Update this table and `docs/api-reference.md` in the same change.
4. Run `npm run test:coverage`, `npm run lint` and `npm run build`.

The [upstream JSON-RPC documentation](https://github.com/AsamK/signal-cli/blob/master/man/signal-cli-jsonrpc.5.adoc),
[D-Bus manual](https://github.com/AsamK/signal-cli/blob/master/man/signal-cli-dbus.5.adoc)
and [CLI manual](https://github.com/AsamK/signal-cli/blob/master/man/signal-cli.1.adoc)
remain the references for supported options and versions.
