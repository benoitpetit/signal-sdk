import { SignalCli } from '../SignalCli';
import { ValidationError } from '../errors';

const ACCOUNT = '+15550100001';
const RECIPIENT = '+15550100002';
const QUOTE_GROUP_ID = 'AAAAAAAAAAAAAAAAAAAAAA==';

describe('signal-cli v0.14.11 quote and envelope payloads', () => {
    let signalCli: SignalCli;
    let sendRequest: jest.SpyInstance;

    beforeEach(() => {
        signalCli = new SignalCli('signal-cli', ACCOUNT, { enableRetry: false });
        sendRequest = jest.spyOn(signalCli as any, 'sendJsonRpcRequest').mockResolvedValue({ timestamp: 1 });
    });

    afterEach(() => {
        signalCli.disconnect();
        jest.clearAllMocks();
    });

    it('forwards quoteGroupId for a private reply', async () => {
        await signalCli.sendMessage(RECIPIENT, 'reply', {
            quote: {
                timestamp: 1,
                author: RECIPIENT,
                text: 'original',
                groupId: QUOTE_GROUP_ID,
            },
        });

        expect(sendRequest).toHaveBeenCalledWith(
            'send',
            expect.objectContaining({
                quoteTimestamp: 1,
                quoteAuthor: RECIPIENT,
                quoteMessage: 'original',
                quoteGroupId: QUOTE_GROUP_ID,
            }),
        );
    });

    it('omits quoteGroupId when absent', async () => {
        await signalCli.sendMessage(RECIPIENT, 'reply', {
            quote: { timestamp: 1, author: RECIPIENT, text: 'original' },
        });

        expect(sendRequest.mock.calls[0][1]).not.toHaveProperty('quoteGroupId');
    });

    it('rejects an empty quote groupId', async () => {
        await expect(
            signalCli.sendMessage(RECIPIENT, 'reply', {
                quote: { timestamp: 1, author: RECIPIENT, text: 'original', groupId: '' },
            }),
        ).rejects.toBeInstanceOf(ValidationError);

        expect(sendRequest).not.toHaveBeenCalled();
    });

    it('preserves quote groupId and textStyles in a received message', () => {
        const message = (signalCli.messages as any).parseEnvelope({
            timestamp: 1,
            source: RECIPIENT,
            dataMessage: {
                message: 'reply',
                quote: {
                    id: 1,
                    author: RECIPIENT,
                    groupId: QUOTE_GROUP_ID,
                    textStyles: [{ start: 0, length: 5, style: 'BOLD' }],
                },
            },
        });

        expect((message.quote as any).groupId).toBe(QUOTE_GROUP_ID);
        expect((message.quote as any).textStyles).toEqual([{ start: 0, length: 5, style: 'BOLD' }]);
    });

    it('exposes isUnidentifiedSender for sealed and normal envelopes', () => {
        const sealed = (signalCli.messages as any).parseEnvelope({
            timestamp: 1,
            source: RECIPIENT,
            isUnidentifiedSender: true,
        });
        const normal = (signalCli.messages as any).parseEnvelope({
            timestamp: 2,
            source: RECIPIENT,
            isUnidentifiedSender: false,
        });

        expect((sealed as any).isUnidentifiedSender).toBe(true);
        expect((normal as any).isUnidentifiedSender).toBe(false);
    });

    it('treats a missing isUnidentifiedSender as false', () => {
        const message = (signalCli.messages as any).parseEnvelope({
            timestamp: 1,
            source: RECIPIENT,
        });

        expect((message as any).isUnidentifiedSender).toBe(false);
    });
});
