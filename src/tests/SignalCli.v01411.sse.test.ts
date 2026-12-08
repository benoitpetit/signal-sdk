import { EventEmitter } from 'events';
import * as http from 'http';
import { SignalCli } from '../SignalCli';

jest.mock('http');
jest.mock('https');

const ACCOUNT = '+15550100001';
const ACI_32 = '84edbab38d1f48f18baedebb7bde3c6e';

function responseFor(url: URL): any {
    const res = new EventEmitter() as any;
    res.statusCode = 200;
    res.destroy = jest.fn();
    res.resume = jest.fn();
    res.on = jest.fn().mockImplementation((event: string, handler: (arg?: any) => void) => {
        if (event === 'data') {
            if (url.pathname === '/api/v1/events') {
                handler(
                    'id: 1700000000000-1\nevent: receive\ndata: {"jsonrpc":"2.0","method":"receive","params":{"envelope":{"dataMessage":{"message":"hi"}}}}\n\n',
                );
            } else {
                handler(JSON.stringify({ jsonrpc: '2.0', result: 'ok', id: '1' }));
            }
        }
        if (event === 'end') {
            handler();
        }
        return res;
    });
    return res;
}

function requestFor(): any {
    const req = new EventEmitter() as any;
    req.write = jest.fn();
    req.end = jest.fn();
    req.setTimeout = jest.fn();
    req.destroy = jest.fn();
    return req;
}

function eventUrls(): URL[] {
    return (http.request as jest.Mock).mock.calls
        .map((call) => call[0] as URL)
        .filter((url) => url.pathname === '/api/v1/events');
}

function lastEventHeaders(): Record<string, string> {
    const calls = (http.request as jest.Mock).mock.calls;
    const eventCalls = calls.filter((call) => (call[0] as URL).pathname === '/api/v1/events');
    const last = eventCalls[eventCalls.length - 1][1] as { headers: Record<string, string> };
    return last.headers;
}

describe('signal-cli v0.14.11 account-scoped SSE', () => {
    beforeEach(() => {
        (http.request as jest.Mock).mockReset();
        (http.request as jest.Mock).mockImplementation((url: unknown, _opts: unknown, cb: any) => {
            setImmediate(() => cb(responseFor(url as URL)));
            return requestFor();
        });
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('adds the configured account to the events endpoint', async () => {
        const signalCli = new SignalCli(ACCOUNT, undefined, {
            daemonMode: 'http',
            httpBaseUrl: 'http://localhost:8080',
            autoReconnect: false,
        });

        await signalCli.connect();

        expect(eventUrls().map((url) => url.searchParams.get('account'))).toEqual([ACCOUNT]);

        signalCli.disconnect();
    });

    it('URL-encodes a phone-number account', async () => {
        const signalCli = new SignalCli(ACCOUNT, undefined, {
            daemonMode: 'http',
            httpBaseUrl: 'http://localhost:8080',
            autoReconnect: false,
        });

        await signalCli.connect();

        expect(String(eventUrls()[0])).toContain(`account=${encodeURIComponent(ACCOUNT)}`);

        signalCli.disconnect();
    });

    it('passes a 32-hex ACI unchanged', async () => {
        const signalCli = new SignalCli(ACI_32, undefined, {
            daemonMode: 'http',
            httpBaseUrl: 'http://localhost:8080',
            autoReconnect: false,
        });

        await signalCli.connect();

        expect(eventUrls()[0].searchParams.get('account')).toBe(ACI_32);

        signalCli.disconnect();
    });

    it('omits the account parameter when no account is configured', async () => {
        const signalCli = new SignalCli({
            daemonMode: 'http',
            httpBaseUrl: 'http://localhost:8080',
            autoReconnect: false,
        });

        await signalCli.connect();

        expect(eventUrls()[0].searchParams.has('account')).toBe(false);

        signalCli.disconnect();
    });

    it('keeps the account parameter when resuming with Last-Event-ID', async () => {
        const signalCli = new SignalCli(ACCOUNT, undefined, {
            daemonMode: 'http',
            httpBaseUrl: 'http://localhost:8080',
            autoReconnect: false,
        });

        await signalCli.connect();
        await (signalCli as any).connectHttpEvents();

        expect(eventUrls()[eventUrls().length - 1].searchParams.get('account')).toBe(ACCOUNT);
        expect(lastEventHeaders()['Last-Event-ID']).toBe('1700000000000-1');

        signalCli.disconnect();
    });
});
