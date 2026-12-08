import { SignalCli } from '../SignalCli';
import { ValidationError } from '../errors';
import { isAccountIdentifier, validateAccountIdentifier, validateRecipient } from '../validators';

const ACI_32 = '84edbab38d1f48f18baedebb7bde3c6e';
const ACCOUNT = '+15550100001';
const ACI_32_UPPER = '84EDBAB38D1F48F18BAEDEBB7BDE3C6E';
const ACI_DASHED = '84edbab3-8d1f-48f1-8bae-debb7bde3c6e';
const PNI_DASHED = `PNI:${ACI_DASHED}`;

describe('signal-cli v0.14.11 32-hex ACI support', () => {
    it('accepts a 32-hex ACI as an account identifier', () => {
        expect(isAccountIdentifier(ACI_32)).toBe(true);
        expect(isAccountIdentifier(ACI_32_UPPER)).toBe(true);
        expect(() => validateAccountIdentifier(ACI_32)).not.toThrow();
    });

    it('treats a 32-hex ACI constructor argument as the account, not a binary path', () => {
        const signalCli = new SignalCli(ACI_32);

        expect((signalCli as any).account).toBe(ACI_32);
        expect((signalCli as any).signalCliPath).not.toBe(ACI_32);

        signalCli.disconnect();
    });

    it('accepts a 32-hex ACI as a recipient', () => {
        expect(() => validateRecipient(ACI_32)).not.toThrow();
        expect(() => validateRecipient(ACI_32_UPPER)).not.toThrow();
    });

    it('rejects 31- or 33-character and non-hex identifiers', () => {
        for (const value of [ACI_32.slice(1), `${ACI_32}0`, `zz${ACI_32.slice(2)}`]) {
            expect(isAccountIdentifier(value)).toBe(false);
            expect(() => validateAccountIdentifier(value)).toThrow(ValidationError);
            expect(() => validateRecipient(value)).toThrow(ValidationError);
        }
    });

    it('keeps dashed UUIDs and PNI-prefixed UUIDs valid', () => {
        expect(isAccountIdentifier(ACI_DASHED)).toBe(true);
        expect(isAccountIdentifier(PNI_DASHED)).toBe(true);
        expect(() => validateAccountIdentifier(ACI_DASHED)).not.toThrow();
        expect(() => validateRecipient(ACI_DASHED)).not.toThrow();
        expect(() => validateRecipient(PNI_DASHED)).not.toThrow();
    });

    it('accepts a 32-hex ACI for recovery registration', async () => {
        const signalCli = new SignalCli('signal-cli', ACCOUNT, { enableRetry: false });
        const cliSpy = jest.spyOn(signalCli as any, 'executeCliCommand').mockResolvedValue('');

        await signalCli.registerWithRecoveryKey(ACI_32, 'a'.repeat(64));

        expect(cliSpy).toHaveBeenCalledWith(['-a', ACI_32, 'register', '--recovery-key', 'a'.repeat(64)]);

        signalCli.disconnect();
    });
});
