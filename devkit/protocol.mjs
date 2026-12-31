// Opt-in devnet reads only. The pinned SBF program is executed locally in LiteSVM.
import { createHash } from 'node:crypto'
import { SystemProgram, PublicKey } from '@solana/web3.js'
const hash = '754f9e87aeeee22af0d34a9e99e0b7e8286e5f47febad42b395865124a99fc83'
const id = 'HqDGZjaVRXJ9MGRQEw7qDc2rAr6iH1n1kAQdCZaCMfMZ'
const programData = 'EXkBmmUF8d64usEuC8kZJq3rA2A3Tf5WUchM5QaTwh2Y'
const oracle = 'Aa2JJfFzUN3V54DXUHRBJowFw416xfZHpPk9DaNy3iYs'
const loader = 'BPFLoaderUpgradeab1e11111111111111111111111'

async function read(method, params) {
  const r = await fetch('https://api.devnet.solana.com', {
    method: 'POST',
    redirect: 'error',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    signal: AbortSignal.timeout(30000),
  })
  if (!r.ok) throw Error('Devnet unavailable for optional protocol tests.')
  return (await r.json()).result
}

if ((await read('getGenesisHash', [])) !== 'EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG')
  throw Error('Wrong cluster.')
const {
  value: [program, data, fees],
} = await read('getMultipleAccounts', [
  [id, programData, oracle],
  { commitment: 'confirmed', encoding: 'base64' },
])
const bytes = Buffer.from(data.data[0], 'base64').subarray(45)
if (
  program.owner !== loader ||
  data.owner !== loader ||
  !program.executable ||
  new PublicKey(Buffer.from(program.data[0], 'base64').subarray(4)).toBase58() !== programData ||
  createHash('sha256').update(bytes).digest('hex') !== hash ||
  fees.owner !== 'pardoTarcc6HKsPcbXkVycxsJsoN9QEzrdHgVdHAGY3'
)
  throw Error('Streamflow devnet program changed. Review before refreshing the test pin.')

export function install(vm) {
  vm.addProgram(new PublicKey(id), bytes)
  vm.setAccount(new PublicKey(oracle), {
    owner: new PublicKey(fees.owner),
    lamports: fees.lamports,
    executable: false,
    data: Buffer.from(fees.data[0], 'base64'),
  })
  const clock = vm.getClock()
  clock.unixTimestamp = 1798758000n
  vm.setClock(clock)
  for (const address of [
    '5SEpbdjFK5FxwTvfsGMXVQTD2v4M2c5tyRTxhdsPkgDw',
    'wdrwhnCv4pzW8beKsbPa4S2UDZrXenjg16KJdKSpb5u',
  ])
    vm.setAccount(new PublicKey(address), {
      owner: SystemProgram.programId,
      lamports: 1e10,
      executable: false,
      data: Buffer.alloc(0),
    })
}
