import { SignalCli } from '../SignalCli';
import { ValidationError } from '../errors';

const ACCOUNT = '+15550100001';
const RECIPIENT = '+15550100002';

describe('signal-cli v0.14.11 sticker wire format', () => {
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

    it('serializes a sticker as packId:stickerId', async () => {
        await signalCli.sendMessage(RECIPIENT, '', {
            sticker: { packId: '00ff', stickerId: 1 },
        });

        expect(sendRequest).toHaveBeenCalledWith(
            'send',
            expect.objectContaining({ sticker: '00ff:1' }),
        );
        expect((sendRequest.mock.calls[0][1] as Record<string, unknown>).sticker).not.toBeInstanceOf(Object);
    });

    it('normalizes a sticker pack ID to lower-case hex', async () => {
        await signalCli.sendMessage(RECIPIENT, '', {
            sticker: { packId: '00FF', stickerId: 42 },
        });

        expect(sendRequest).toHaveBeenCalledWith(
            'send',
            expect.objectContaining({ sticker: '00ff:42' }),
        );
    });

    it('rejects a malformed sticker pack ID', async () => {
        for (const packId of ['abc', '00gg', '', '0x00ff']) {
            await expect(
                signalCli.sendMessage(RECIPIENT, '', { sticker: { packId, stickerId: 1 } }),
            ).rejects.toBeInstanceOf(ValidationError);
        }

        expect(sendRequest).not.toHaveBeenCalled();
    });

    it('rejects a sticker ID outside the 32-bit integer range', async () => {
        for (const stickerId of [2147483648, -1, 1.5, NaN]) {
            await expect(
                signalCli.sendMessage(RECIPIENT, '', { sticker: { packId: '00ff', stickerId } }),
            ).rejects.toBeInstanceOf(ValidationError);
        }

        expect(sendRequest).not.toHaveBeenCalled();
    });

    it('does not send when sticker validation fails', async () => {
        await expect(
            signalCli.sendMessage(RECIPIENT, '', { sticker: { packId: '00ff', stickerId: 2147483648 } }),
        ).rejects.toBeInstanceOf(ValidationError);

        expect(sendRequest).not.toHaveBeenCalled();
    });
});
