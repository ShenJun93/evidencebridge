import test from 'node:test';
import assert from 'node:assert/strict';

for (const site of ['a', 'b']) {
  const { LlmClient } = await import(`./sites/${site}/runtime/llm.js`);
  const { ProviderHttpError } = await import(`./sites/${site}/runtime/provider-http-error.js`);
  const key = 'synthetic-p44-test-value-NOT-A-CREDENTIAL';
  for (const [status, contentType, body] of [
    [401, 'application/json', JSON.stringify({error:{message: 'Rejected ' + key + ' and ' + key}})],
    [429, 'text/plain', 'Limit reached for ' + key],
    [503, 'text/html', '<html>Rejected ' + key + '</html>'],
  ]) {
    test(`${site}: HTTP ${status} redacts reflected BYOK value before trace and visitor error`, async () => {
      const records = [];
      const trace = {start: () => 1, update: (...args) => records.push(args), fail: (_, e) => records.push({message:e.message, body:e.body})};
      const originalFetch = globalThis.fetch;
      globalThis.fetch = async (_url, init) => {
        assert.equal(init.headers.Authorization, 'Bearer ' + key);
        return new Response(body, {status, headers:{'Content-Type':contentType}});
      };
      try {
        const client = new LlmClient({baseUrl:'https://provider.example/v1', apiKey:key, trace});
        await assert.rejects(client.chat({model:'real-test-model', messages:[{role:'user',content:'test'}]}), e => {
          assert.ok(e instanceof ProviderHttpError);
          assert.equal(e.status,status);
          assert.ok(!e.message.includes(key));
          assert.ok(!e.body.includes(key));
          assert.ok(e.body.includes('[key removed]'));
          return true;
        });
        assert.ok(!JSON.stringify(records).includes(key));
        assert.ok(JSON.stringify(records).includes('[key removed]'));
      } finally {globalThis.fetch = originalFetch;}
    });
  }
  test(`${site}: ordinary provider detail retained without a reflected key`, () => {
    const e=ProviderHttpError.fromReply(429,'Ordinary quota detail','https://provider.example/v1',key);
    assert.equal(e.body,'Ordinary quota detail');
    assert.match(e.message,/Ordinary quota detail/);
  });
}
