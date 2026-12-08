import { SignalCli } from '../SignalCli';
import { ValidationError } from '../errors';

const ACCOUNT = '+15550100001';
const RECIPIENT = '+15550100002';

describe('signal-cli v0.14.11 message body ranges', () => {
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

    it('accepts ranges that end exactly at the message text end', async () => {
        await signalCli.sendMessage(RECIPIENT, 'hello', {
            mentions: [{ start: 0, length: 5, number: RECIPIENT }],
            textStyles: [{ start: 0, length: 5, style: 'BOLD' }],
        });

        expect(sendRequest).toHaveBeenCalledWith(
            'send',
            expect.objectContaining({
                message: 'hello',
                mentions: [`0:5:${RECIPIENT}`],
                textStyles: ['0:5:BOLD'],
            }),
        );
    });

    it('rejects mentions that end after the message text', async () => {
        await expect(
            signalCli.sendMessage(RECIPIENT, 'hello', {
                mentions: [{ start: 0, length: 6, number: RECIPIENT }],
            }),
        ).rejects.toBeInstanceOf(ValidationError);

        expect(sendRequest).not.toHaveBeenCalled();
    });

    it('rejects text styles that end after the message text', async () => {
        for (const style of [
            { start: 0, length: 6, style: 'BOLD' as const },
            { start: 5, length: 1, style: 'BOLD' as const },
            { start: 6, length: 0, style: 'BOLD' as const },
        ]) {
            await expect(signalCli.sendMessage(RECIPIENT, 'hello', { textStyles: [style] })).rejects.toBeInstanceOf(
                ValidationError,
            );
        }

        expect(sendRequest).not.toHaveBeenCalled();
    });

    it('counts body ranges in UTF-16 code units', async () => {
        const text = '😀a';

        await expect(
            signalCli.sendMessage(RECIPIENT, text, {
                textStyles: [{ start: 0, length: 3, style: 'BOLD' }],
            }),
        ).resolves.toBeDefined();

        await expect(
            signalCli.sendMessage(RECIPIENT, text, {
                textStyles: [{ start: 0, length: 4, style: 'BOLD' }],
            }),
        ).rejects.toBeInstanceOf(ValidationError);
    });

    it('rejects non-integer, negative or 32-bit-overflow ranges', async () => {
        const invalidRanges = [
            { start: 2147483648, length: 1 },
            { start: 0, length: 2147483648 },
            { start: 1.5, length: 1 },
            { start: 0, length: 1.5 },
            { start: -1, length: 1 },
            { start: 0, length: -1 },
            { start: NaN, length: 1 },
        ];

        for (const range of invalidRanges) {
            await expect(
                signalCli.sendMessage(RECIPIENT, 'hello', {
                    textStyles: [{ ...range, style: 'BOLD' }],
                }),
            ).rejects.toBeInstanceOf(ValidationError);
        }

        expect(sendRequest).not.toHaveBeenCalled();
    });

    it('validates quote range numbers without bounding them to the quote text', async () => {
        await expect(
            signalCli.sendMessage(RECIPIENT, 'reply', {
                quote: {
                    timestamp: 1,
                    author: RECIPIENT,
                    text: 'hi',
                    mentions: [{ start: 0, length: 99, number: RECIPIENT }],
                },
            }),
        ).resolves.toBeDefined();

        await expect(
            signalCli.sendMessage(RECIPIENT, 'reply', {
                quote: {
                    timestamp: 1,
                    author: RECIPIENT,
                    text: 'hi',
                    textStyles: [{ start: 2147483648, length: 1, style: 'BOLD' }],
                },
            }),
        ).rejects.toBeInstanceOf(ValidationError);
    });

    it('rejects an unknown text-style name at runtime', async () => {
        await expect(
            signalCli.sendMessage(RECIPIENT, 'hello', {
                textStyles: [{ start: 0, length: 5, style: 'UNDERLINE' as any }],
            }),
        ).rejects.toBeInstanceOf(ValidationError);

        expect(sendRequest).not.toHaveBeenCalled();
    });
});
