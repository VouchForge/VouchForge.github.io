// Opt-in integration suite. Importing protocol.mjs requires live, read-only
// devnet access and fails if the Streamflow executable digest changes.
// All signatures are ephemeral local LiteSVM transactions. No RPC writes.
import test from 'node:test'
import assert from 'node:assert/strict'
import { FailedTransactionMetadata, LiteSVM } from 'litesvm'
import { Keypair, SystemProgram, Transaction } from '@solana/web3.js'
import {
  TOKEN_PROGRAM_ID,
  TOKEN_2022_PROGRAM_ID,
  MintLayout,
  createInitializeMint2Instruction,
  createAssociatedTokenAccountIdempotentInstruction,
  createMintToCheckedInstruction,
  createSetAuthorityInstruction,
  AuthorityType,
  unpackAccount,
} from '@solana/spl-token'
import { install } from './protocol.mjs'
import { schedule } from './schedule.ts'
import { attestStreamflow, readStream, streamV2, verifyCustody, verifyFunding, withdrawV2 } from './stream.ts'

const start = '2027-01-01T00:00:00Z'
const cliff = '2027-01-01T01:00:00Z'
const end = '2027-01-01T02:00:00Z'
const decimals = 6
const fee = 5000

await attestStreamflow(true)

for (const program of [TOKEN_PROGRAM_ID, TOKEN_2022_PROGRAM_ID]) {
  const standard = program.equals(TOKEN_PROGRAM_ID) ? 'SPL' : 'Token-2022'
  for (const amount of ['10', '0.000001']) {
    const terms = schedule({ start, cliff, end, amount, decimals })
    const scenario =
      terms.installments === 1 ? 'single installment with zero token fee' : 'partial and final claims'
    test('Pinned Streamflow on LiteSVM · two signers · ' + scenario + ' · ' + standard, () => {
      const vm = new LiteSVM()
      install(vm)
      const sender = Keypair.generate(),
        recipient = Keypair.generate(),
        mint = Keypair.generate()
      const lock = streamV2(sender.publicKey, recipient.publicKey, mint.publicKey, program, terms)
      for (const user of [sender, recipient])
        vm.setAccount(user.publicKey, {
          lamports: 1e10,
          owner: SystemProgram.programId,
          executable: false,
          data: Buffer.alloc(0),
        })

      function execute(payer, instructions, signers = [], fails = false) {
        vm.expireBlockhash()
        const tx = new Transaction({ feePayer: payer.publicKey, recentBlockhash: vm.latestBlockhash() }).add(
          ...instructions,
        )
        tx.sign(payer, ...signers)
        const result = vm.sendTransaction(tx)
        if (fails) {
          assert.ok(
            result instanceof FailedTransactionMetadata,
            'expected early or repeated withdrawal to fail',
          )
          return
        }
        if (result instanceof FailedTransactionMetadata) assert.fail(result.meta().logs().join('\n'))
      }
      const read = (key) => {
        const account = vm.getAccount(key)
        return account && { ...account, data: Buffer.from(account.data) }
      }
      const balance = (key) => {
        const account = read(key)
        return account ? unpackAccount(key, account, program).amount : 0n
      }
      const time = (seconds) => {
        const c = vm.getClock()
        c.unixTimestamp = BigInt(seconds)
        vm.setClock(c)
      }
      const lookup = () => {
        // The original builder is deliberately not reused to recover a claim.
        const metadata = read(lock.stream)
        const recovered = readStream(lock.stream, metadata, program)
        return verifyCustody(recovered, metadata, read(recovered.escrow))
      }

      execute(
        sender,
        [
          SystemProgram.createAccount({
            fromPubkey: sender.publicKey,
            newAccountPubkey: mint.publicKey,
            space: MintLayout.span,
            lamports: Number(vm.minimumBalanceForRentExemption(BigInt(MintLayout.span))),
            programId: program,
          }),
          createInitializeMint2Instruction(mint.publicKey, decimals, sender.publicKey, null, program),
          createAssociatedTokenAccountIdempotentInstruction(
            sender.publicKey,
            lock.ata,
            sender.publicKey,
            mint.publicKey,
            program,
          ),
          createMintToCheckedInstruction(
            mint.publicKey,
            lock.ata,
            sender.publicKey,
            terms.raw * 2n,
            decimals,
            [],
            program,
          ),
          createSetAuthorityInstruction(
            mint.publicKey,
            sender.publicKey,
            AuthorityType.MintTokens,
            null,
            [],
            program,
          ),
        ],
        [mint],
      )

      const beforeSol = read(sender.publicKey).lamports
      const beforeTokens = balance(lock.ata)
      const destinations = () => [read(lock.recipientAta), read(lock.treasuryAta)]
      const before = destinations()
      execute(sender, [lock.instruction])
      const protocolFee = verifyFunding(
        lock,
        read(lock.stream),
        read(lock.escrow),
        beforeTokens - balance(lock.ata),
        beforeSol - read(sender.publicKey).lamports,
        { before, after: destinations(), networkFee: fee },
      )
      assert.equal(protocolFee, terms.raw / 200n)
      assert.equal(lookup().withdrawn, 0n)
      assert.equal(balance(lock.escrow), terms.raw + protocolFee)
      assert.throws(() => withdrawV2(lookup(), sender.publicKey, 1n), /recipient/)
      const claim = (quantity, fails = false) =>
        execute(recipient, [withdrawV2(lookup(), recipient.publicKey, quantity)], [], fails)

      for (const at of [terms.cliff - 1, terms.cliff, terms.cliff + terms.period - 1]) {
        time(at)
        claim(1n, true)
        assert.equal(balance(lock.recipientAta), 0n)
        assert.equal(balance(lock.escrow), terms.raw + protocolFee)
      }
      time(terms.cliff + terms.period)
      claim(terms.per)
      if (terms.installments > 1) {
        const partial = lookup()
        assert.equal(partial.withdrawn, terms.per)
        assert.equal(partial.closed, false)
        assert.equal(balance(lock.recipientAta), terms.per)
        assert.equal(balance(lock.treasuryAta), partial.feeWithdrawn)
        claim(1n, true)
        assert.equal(lookup().withdrawn, terms.per)
        time(terms.end)
        claim(terms.raw - terms.per)
      }
      const final = lookup()
      assert.ok(final.closed)
      assert.equal(final.withdrawn, terms.raw)
      assert.equal(final.feeWithdrawn, protocolFee)
      assert.equal(balance(lock.recipientAta), terms.raw)
      assert.equal(balance(lock.treasuryAta), protocolFee)
      assert.equal(read(lock.escrow), null)
      assert.equal(balance(lock.ata) + balance(lock.recipientAta) + balance(lock.treasuryAta), beforeTokens)
      claim(1n, true)
      assert.equal(balance(lock.recipientAta), terms.raw)
    })
  }
}
