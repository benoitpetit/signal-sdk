import { SignalCli } from '../SignalCli';
import { MessageError, ValidationError } from '../errors';

const ACCOUNT = '+15550100001';
const RECIPIENT = '+15550100002';

describe('signal-cli v0.14.11 poll question limits', () => {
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

    it('accepts a 200-character poll question', async () => {
        const question = 'q'.repeat(200);

        await signalCli.sendPollCreate({ question, options: ['Approve', 'Hold'], recipients: [RECIPIENT] });

        expect(sendRequest).toHaveBeenCalledWith(
            'sendPollCreate',
            expect.objectContaining({ question, options: ['Approve', 'Hold'] }),
        );
    });

    it('rejects a 201-character poll question', async () => {
        await expect(
            signalCli.sendPollCreate({
                question: 'q'.repeat(201),
                options: ['Approve', 'Hold'],
                recipients: [RECIPIENT],
            }),
        ).rejects.toBeInstanceOf(ValidationError);

        expect(sendRequest).not.toHaveBeenCalled();
    });

    it('rejects an empty or blank poll question', async () => {
        for (const question of ['', '   ', '\t\n']) {
            await expect(
                signalCli.sendPollCreate({ question, options: ['Approve', 'Hold'], recipients: [RECIPIENT] }),
            ).rejects.toBeInstanceOf(MessageError);
        }

        expect(sendRequest).not.toHaveBeenCalled();
    });

    it('does not send an invalid poll', async () => {
        await expect(
            signalCli.sendPollCreate({
                question: '   ',
                options: ['Approve', 'Hold'],
                recipients: [RECIPIENT],
            }),
        ).rejects.toBeInstanceOf(MessageError);

        expect(sendRequest).not.toHaveBeenCalled();
    });
});
