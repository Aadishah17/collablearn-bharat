import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'

test('notebook smoke checks two cited answers and both speech products with no live network or credential output', () => {
  function run(key: string) {
    const mock = `
      const wav=Buffer.alloc(100)
      wav.write('RIFF');wav.write('WAVE',8)
      globalThis.fetch=async(url,init)=>{
        if(url.endsWith('/speech-to-text')) return Response.json({transcript:'offline transcript'})
        if(url.endsWith('/text-to-speech')) return Response.json({audios:[wav.toString('base64')]})
        const body=JSON.parse(init.body)
        const data=JSON.parse(body.messages[1].content)
        const explain=body.response_format.json_schema.name==='source_feedback'
        const p={text:'आधी क्रम तपासा.',passage:1,question:'का?',...(explain?{claim:data.question,verdict:'conflict'}:{heading:'क्रम'})}
        return Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify(body.response_format.json_schema.name==='source_followup'?{question:'टोक कधी वगळाल?'}:{points:[p]})}}]})
      }`
    return spawnSync(
      process.execPath,
      ['--import', 'data:text/javascript,' + encodeURIComponent(mock), 'scripts/smoke.ts', '--notebook'],
      {
        encoding: 'utf8',
        timeout: 12000,
        env: { ...process.env, SARVAM_API_KEY: key },
      },
    )
  }
  const denied = run('')
  assert.equal(denied.status, 2)
  assert.match(denied.stderr, /No requests were sent/)
  const r = run('synthetic-placeholder')
  assert.equal(r.status, 0, r.stderr)
  assert.doesNotMatch(r.stdout + r.stderr, /synthetic-placeholder|offline transcript|क्रम तपासा/)
  assert.match(r.stdout, /"requests":4/)
  assert.match(r.stdout, /"citations":1/)
  assert.match(r.stdout, /"citations":2/)
})
