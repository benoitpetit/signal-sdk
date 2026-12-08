import { BaseManager } from './BaseManager';
import {
    SendMessageOptions,
    SendResponse,
    Message,
    ReceiveOptions,
    ReceiptType,
    PollCreateOptions,
    PollVoteOptions,
    PollTerminateOptions,
    GetAttachmentOptions,
    StoryOptions,
    UploadProgress,
} from '../interfaces';
// v0.14.0 — no additional imports needed, flags are part of existing interfaces
import {
    validateAttachments,
    validateAttachmentBlurhash,
    validateAttachmentDimensions,
    validateBodyRangeBounds,
    validateBodyRangeNumbers,
    validateRecipient,
    validateMessage,
    validateSticker,
    validateTimestamp,
    validateGroupId,
} from '../validators';
import { AttachmentError, MessageError, ValidationError } from '../errors';
import { withRetry } from '../retry';

export class MessageManager extends BaseManager {
    /** Post an image or video attachment to My Story or to a group (v0.14.6+). */
    async sendStory(options: StoryOptions): Promise<SendResponse> {
        if (!options.attachment?.trim()) {
            throw new MessageError('Story attachment is required');
        }

        const params: Record<string, unknown> = {
            account: this.account,
            attachment: options.attachment,
        };
        if (options.groupId) {
            validateGroupId(options.groupId);
            params.groupId = options.groupId;
        }
        if (options.allowReplies === false) {
            params.noReplies = true;
        }

        return this.sendRequest<SendResponse>('sendStory', params);
    }

    async sendMessage(
        recipient: string,
        message: string,
        options: Omit<SendMessageOptions, 'message'> = {},
    ): Promise<SendResponse> {
        return withRetry(
            async () => {
                validateMessage(message);
                const mentions = options.mentions ?? [];
                const textStyles = options.textStyles ?? [];
                // v0.14.11 — Signal clients drop a message whose body range ends
                // after its text; count UTF-16 code units and validate before send.
                validateBodyRangeNumbers(mentions, textStyles);
                validateBodyRangeBounds(message, mentions, textStyles);
                if (options.timestamp !== undefined) {
                    validateTimestamp(options.timestamp);
                    if (!Number.isInteger(options.timestamp)) {
                        throw new ValidationError('Timestamp must be an integer', 'timestamp');
                    }
                    if (options.editTimestamp !== undefined || options.endSession === true) {
                        throw new MessageError('A custom timestamp cannot be combined with editTimestamp or endSession');
                    }
                }
                if (options.attachments) {
                    validateAttachments(options.attachments);
                }

                // v0.14.9 — positional per-attachment metadata; '' skips one attachment.
                // A non-empty array longer than the attachment list (including a list
                // with no attachments at all) is rejected by the validators.
                const attachmentCount = options.attachments?.length ?? 0;
                if (options.attachmentDimensions) {
                    validateAttachmentDimensions(options.attachmentDimensions, attachmentCount);
                }
                if (options.attachmentBlurhash) {
                    validateAttachmentBlurhash(options.attachmentBlurhash, attachmentCount);
                }

                const params: Record<string, unknown> = {
                    message,
                    account: this.account,
                };

                if (options.timestamp !== undefined) {
                    params.timestamp = options.timestamp;
                }

                if (this.isGroupId(recipient)) {
                    validateGroupId(recipient);
                    params.groupId = recipient;
                } else {
                    validateRecipient(recipient);
                    params.recipients = [recipient];
                }

                if (options.attachments && options.attachments.length > 0) {
                    params.attachments = options.attachments;
                }
                if (options.expiresInSeconds !== undefined) {
                    params.expiresInSeconds = options.expiresInSeconds;
                }
                if (options.isViewOnce) {
                    params.viewOnce = options.isViewOnce;
                }

                if (mentions.length > 0) {
                    params.mentions = mentions.map((m) => `${m.start}:${m.length}:${m.recipient || m.number}`);
                }

                if (textStyles.length > 0) {
                    params.textStyles = textStyles.map((ts) => `${ts.start}:${ts.length}:${ts.style}`);
                }

                if (options.quote) {
                    const quoteMentions = options.quote.mentions ?? [];
                    const quoteTextStyles = options.quote.textStyles ?? [];
                    // Upstream validates quote range numbers but not their bounds
                    // against the quoted text (v0.14.11, #2167/#2170).
                    validateBodyRangeNumbers(quoteMentions, quoteTextStyles);

                    params.quoteTimestamp = options.quote.timestamp;
                    params.quoteAuthor = options.quote.author;
                    if (options.quote.text) {
                        params.quoteMessage = options.quote.text;
                    }
                    if (options.quote.groupId !== undefined) {
                        validateGroupId(options.quote.groupId);
                        params.quoteGroupId = options.quote.groupId;
                    }
                    if (quoteMentions.length > 0) {
                        params.quoteMentions = quoteMentions.map(
                            (m) => `${m.start}:${m.length}:${m.recipient || m.number}`,
                        );
                    }
                    if (quoteTextStyles.length > 0) {
                        params.quoteTextStyles = quoteTextStyles.map(
                            (ts) => `${ts.start}:${ts.length}:${ts.style}`,
                        );
                    }
                }

                if (options.linkPreview) {
                    params.linkPreview = true;
                }
                if (options.previewUrl) {
                    params.previewUrl = options.previewUrl;
                }
                if (options.previewTitle) {
                    params.previewTitle = options.previewTitle;
                }
                if (options.previewDescription) {
                    params.previewDescription = options.previewDescription;
                }
                if (options.previewImage) {
                    params.previewImage = options.previewImage;
                }

                if (options.editTimestamp) {
                    params.editTimestamp = options.editTimestamp;
                }

                if (options.storyTimestamp && options.storyAuthor) {
                    params.storyTimestamp = options.storyTimestamp;
                    params.storyAuthor = options.storyAuthor;
                }

                if (options.noteToSelf) {
                    params.noteToSelf = options.noteToSelf;
                }

                if (options.endSession) {
                    params.endSession = options.endSession;
                }

                if (options.sticker) {
                    // v0.14.11 — signal-cli reads this parameter with getString and
                    // expects the same `packId:stickerId` shape as `send --sticker`.
                    validateSticker(options.sticker);
                    params.sticker = `${options.sticker.packId.toLowerCase()}:${options.sticker.stickerId}`;
                }

                // v0.14.0 — send without urgent flag (no push notification triggered)
                if (options.noUrgent) {
                    params.noUrgent = true;
                }

                // v0.14.2 — mark attachments as voice notes
                if (options.voiceNote) {
                    params.voiceNote = true;
                }

                // v0.13.0 — send a non-sync message when self is part of recipients/groups
                if (options.notifySelf) {
                    params.notifySelf = true;
                }

                // v0.14.9 — per-attachment dimensions and BlurHashes, positionally aligned
                // with `attachments`. Empty strings skip an attachment and are forwarded as-is.
                if (options.attachmentDimensions && options.attachmentDimensions.length > 0) {
                    params.attachmentDimensions = options.attachmentDimensions;
                }
                if (options.attachmentBlurhash && options.attachmentBlurhash.length > 0) {
                    params.attachmentBlurhash = options.attachmentBlurhash;
                }

                try {
                    return await this.sendRequest('send', params);
                } catch (error) {
                    throw toAttachmentError(error);
                }
            },
            {
                maxAttempts: this.config.maxRetries,
                initialDelay: this.config.retryDelay,
                enabled: this.config.enableRetry,
            },
        );
    }

    async sendReaction(
        recipient: string,
        targetAuthor: string,
        targetTimestamp: number,
        emoji: string,
        remove: boolean = false,
        isStory: boolean = false,
    ): Promise<SendResponse> {
        const params: Record<string, unknown> = {
            emoji,
            targetAuthor,
            targetTimestamp,
            remove,
            account: this.account,
        };
        if (isStory) {
            params.story = true;
        }
        if (this.isGroupId(recipient)) {
            params.groupId = recipient;
        } else {
            params.recipients = [recipient];
        }
        return this.sendRequest('sendReaction', params);
    }

    async sendTyping(recipient: string, stop: boolean = false): Promise<void> {
        const params: Record<string, unknown> = { stop, account: this.account };
        if (this.isGroupId(recipient)) {
            params.groupId = recipient;
        } else {
            params.recipients = [recipient];
        }
        await this.sendRequest('sendTyping', params);
    }

    async remoteDeleteMessage(recipient: string, targetTimestamp: number): Promise<void> {
        const params: Record<string, unknown> = { targetTimestamp, account: this.account };
        if (this.isGroupId(recipient)) {
            params.groupId = recipient;
        } else {
            params.recipients = [recipient];
        }
        await this.sendRequest('remoteDelete', params);
    }

    async sendReceipt(recipient: string, targetTimestamp: number, type: ReceiptType = 'read'): Promise<void> {
        await this.sendRequest('sendReceipt', { account: this.account, recipient, targetTimestamp, type });
    }

    async receive(options: ReceiveOptions = {}): Promise<Message[]> {
        const params: Record<string, unknown> = { account: this.account };

        if (options.timeout !== undefined) {
            params.timeout = options.timeout;
        }

        if (options.maxMessages !== undefined) {
            params.maxMessages = options.maxMessages;
        }

        if (options.ignoreAttachments) {
            params.ignoreAttachments = true;
        }

        if (options.ignoreStories) {
            params.ignoreStories = true;
        }

        // v0.14.0 flags
        if (options.ignoreAvatars) {
            params.ignoreAvatars = true;
        }

        if (options.ignoreStickers) {
            params.ignoreStickers = true;
        }

        if (options.sendReadReceipts) {
            params.sendReadReceipts = true;
        }

        try {
            const result = await this.sendRequest('receive', params);

            if (Array.isArray(result)) {
                return result.map((envelope) => this.parseEnvelope(envelope));
            }

            return [];
        } catch (error) {
            this.logger.error('Failed to receive messages:', error);
            throw error;
        }
    }

    private parseEnvelope(envelope: Record<string, unknown>): Message {
        const message: Message = {
            timestamp: (envelope.timestamp as number | undefined) || Date.now(),
            source: (envelope.source as string | undefined) || (envelope.sourceNumber as string | undefined) || '',
            sourceUuid: envelope.sourceUuid as string | undefined,
            sourceDevice: envelope.sourceDevice as number | undefined,
            // v0.14.11 — required boolean in the receive JSON; older daemons omit it.
            isUnidentifiedSender: envelope.isUnidentifiedSender === true,
        };

        if (envelope.dataMessage) {
            const data = envelope.dataMessage as Record<string, unknown>;
            const textAttachment = data.textAttachment as Record<string, unknown> | undefined;
            const groupInfo = data.groupInfo as Record<string, unknown> | undefined;
            message.text = (data.message as string | undefined) || (data.body as string | undefined) || (textAttachment?.text as string | undefined);
            message.groupId = groupInfo?.groupId as string | undefined;
            message.attachments = data.attachments as Message['attachments'];
            message.mentions = data.mentions as Message['mentions'];
            message.quote = data.quote as Message['quote'];
            message.reaction = data.reaction as Message['reaction'];
            message.sticker = data.sticker as Message['sticker'];
            message.expiresInSeconds = data.expiresInSeconds as number | undefined;
            message.viewOnce = data.viewOnce as boolean | undefined;
            message.pinnedMessageTimestamps = data.pinnedMessageTimestamps as Message['pinnedMessageTimestamps'];
        }

        if (envelope.syncMessage) {
            message.syncMessage = envelope.syncMessage as unknown;
        }

        if (envelope.receiptMessage) {
            message.receipt = envelope.receiptMessage as unknown;
        }

        if (envelope.typingMessage) {
            message.typing = envelope.typingMessage as unknown;
        }

        return message;
    }

    async sendPollCreate(options: PollCreateOptions): Promise<SendResponse> {
        this.logger.debug('Sending poll create', options);

        validateMessage(options.question, 200);

        if (options.question.trim().length === 0) {
            throw new MessageError('Poll question must not be empty');
        }

        if (!options.options || options.options.length < 2) {
            throw new MessageError('Poll must have at least 2 options');
        }

        if (options.options.length > 10) {
            throw new MessageError('Poll cannot have more than 10 options');
        }

        // v0.14.2 — Enforce poll option length between 1 and 100 characters
        for (let i = 0; i < options.options.length; i++) {
            const option = options.options[i];
            if (option.length < 1) {
                throw new MessageError(`Poll option ${i + 1} must be at least 1 character long`);
            }
            if (option.length > 100) {
                throw new MessageError(`Poll option ${i + 1} cannot exceed 100 characters`);
            }
        }

        const params: Record<string, unknown> = {
            question: options.question,
            options: options.options,
            account: this.account,
        };

        if (options.multiSelect !== undefined) {
            params['no-multi'] = !options.multiSelect
        }

        if (options.groupId) {
            validateGroupId(options.groupId);
            params.groupId = options.groupId;
        } else if (options.recipients) {
            params.recipients = options.recipients.map((r) => {
                validateRecipient(r);
                return r;
            });
        } else {
            throw new MessageError('Must specify either recipients or groupId');
        }

        return this.sendRequest('sendPollCreate', params);
    }

    async sendPollVote(recipient: string, options: PollVoteOptions): Promise<SendResponse> {
        this.logger.debug('Sending poll vote', { recipient, options });

        validateRecipient(options.pollAuthor);
        validateTimestamp(options.pollTimestamp);

        if (!options.optionIndexes || options.optionIndexes.length === 0) {
            throw new MessageError('Must specify at least one option to vote for');
        }

        const params: Record<string, unknown> = {
            pollAuthor: options.pollAuthor,
            pollTimestamp: options.pollTimestamp,
            options: options.optionIndexes,
            account: this.account,
        };

        if (options.voteCount !== undefined) {
            params.voteCount = options.voteCount;
        }

        if (this.isGroupId(recipient)) {
            validateGroupId(recipient);
            params.groupId = recipient;
        } else {
            validateRecipient(recipient);
            params.recipient = recipient;
        }

        return this.sendRequest('sendPollVote', params);
    }

    async sendPollTerminate(recipient: string, options: PollTerminateOptions): Promise<SendResponse> {
        this.logger.debug('Sending poll terminate', { recipient, options });

        validateTimestamp(options.pollTimestamp);

        const params: Record<string, unknown> = {
            pollTimestamp: options.pollTimestamp,
            account: this.account,
        };

        if (this.isGroupId(recipient)) {
            validateGroupId(recipient);
            params.groupId = recipient;
        } else {
            validateRecipient(recipient);
            params.recipient = recipient;
        }

        return this.sendRequest('sendPollTerminate', params);
    }

    async getAttachment(options: GetAttachmentOptions): Promise<string> {
        this.logger.debug('Getting attachment', options);

        if (!options.id) {
            throw new MessageError('Attachment ID is required');
        }

        const params: Record<string, unknown> = {
            id: options.id,
            account: this.account,
        };

        if (options.groupId) {
            validateGroupId(options.groupId);
            params.groupId = options.groupId;
        } else if (options.recipient) {
            validateRecipient(options.recipient);
            params.recipient = options.recipient;
        }

        const result = await this.sendRequest<{ data?: string } | string>('getAttachment', params);
        return (result as { data?: string }).data || (result as string);
    }

    /**
     * Send a message with progress callback.
     *
     * **Note:** The progress callback currently provides simulated progress (0-100 in steps of 10)
     * for attachment uploads. This is not the actual upload progress from signal-cli, as JSON-RPC
     * does not provide real-time upload progress feedback. The simulation occurs before the actual
     * send operation and is for UX purposes only.
     *
     * @param recipient - Recipient phone number or group ID
     * @param message - Message text
     * @param options - Send options including onProgress callback
     * @returns Send response
     */
    async sendMessageWithProgress(
        recipient: string,
        message: string,
        options: SendMessageOptions & {
            onProgress?: (progress: UploadProgress) => void;
        } = {},
    ): Promise<SendResponse> {
        const { onProgress, ...sendOptions } = options;

        // Simulate progress for UX purposes - actual JSON-RPC doesn't provide real-time progress
        if (onProgress && sendOptions.attachments && sendOptions.attachments.length > 0) {
            for (let i = 0; i <= 100; i += 10) {
                onProgress({
                    total: 100,
                    uploaded: i,
                    percentage: i,
                    simulated: true,
                });
                await new Promise((resolve) => setTimeout(resolve, 50));
            }
        }

        return this.sendMessage(recipient, message, sendOptions);
    }
}

/**
 * Since signal-cli v0.14.9, an attachment that cannot be prepared or uploaded aborts the
 * whole send and is reported as `AttachmentInvalidException`. signal-cli surfaces it as an
 * internal JSON-RPC error, so the SDK recognises it here and rethrows a typed error whose
 * message is upstream's label, for example `inline attachment #1: Invalid data URI`.
 */
const ATTACHMENT_FAILURE_MARKER = '(AttachmentInvalidException)';
const SEND_FAILURE_PREFIX = 'Failed to send message: ';

function toAttachmentError(error: unknown): unknown {
    if (!(error instanceof Error)) {
        return error;
    }

    const message = error.message;
    const markerIndex = message.lastIndexOf(ATTACHMENT_FAILURE_MARKER);
    if (markerIndex === -1) {
        return error;
    }

    const prefixIndex = message.indexOf(SEND_FAILURE_PREFIX);
    const detail =
        prefixIndex === -1
            ? message.slice(0, markerIndex).trim()
            : message.slice(prefixIndex + SEND_FAILURE_PREFIX.length, markerIndex).trim();

    return new AttachmentError(detail || 'Attachment upload failed');
}
