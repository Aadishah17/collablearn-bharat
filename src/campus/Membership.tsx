import { useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { BookOpen, Download, Star } from 'lucide-react'
import { prices, type Receipt, type Achievement, type Overview } from '../../shared/operations'
import { Confirm, Title, SignIn, fileDownload, useDesk, useLoad, useSend } from './common'
import { titles } from '../../shared/course'
type Cycle = Receipt['cycle']
const cost = (cycle: Cycle) => '₹' + prices[cycle].toLocaleString('en-IN')
function Journal() {
  const { l, state } = useDesk()
  const stats = useLoad<Overview>('overview')
  const awards = useLoad<Achievement>('achievements')
  if (!stats.data) return stats.fallback
  if (!awards.data) return awards.fallback
  const a = awards.data,
    s = stats.data
  const note = [
    '# My study journal',
    new Date().toLocaleDateString(),
    a.rank + ' · ' + a.xp + ' XP · ' + a.streak + ' study days in a row',
    s.plans + ' plans · ' + s.progress + '% self-reported progress · ' + s.read + ' chapters read',
    s.completed + ' completed sessions',
    '## Classroom checks',
    ...state.history.map(
      (x) =>
        '- ' +
        new Date(x.time).toLocaleString() +
        ' · ' +
        titles(l)[x.conceptId] +
        ' · ' +
        (x.passed ? 'passed' : 'review'),
    ),
    '## Reflection',
    'What did I change after a counterexample?',
    'Which skill needs another check?',
  ].join('\n\n')
  return (
    <button className="outline" onClick={() => fileDownload(note, 'text/markdown', 'study-journal.md')}>
      <Download size={16} />
      Download study journal
    </button>
  )
}
export function Membership() {
  const { me, reload, w } = useDesk()
  const active = !!me && me.proUntil > Date.now()
  const [cycle, pick] = useState<Cycle>('monthly')
  const receipts = useLoad<Receipt[]>('receipts', false, !!me)
  const { send, notice } = useSend()
  return (
    <>
      <Title
        title={w('Membership')}
        description="Practice checkout only. The prices illustrate billing cycles. No money moves, no subscription renews and no service credits are included."
      />
      <div className="row wrap">
        <button className="outline" aria-pressed={cycle === 'monthly'} onClick={() => pick('monthly')}>
          Monthly
        </button>
        <button className="outline" aria-pressed={cycle === 'annual'} onClick={() => pick('annual')}>
          Annual
        </button>
        <span className="chip">Annual example · 20% lower</span>
      </div>
      <div className="split">
        <article className="panel stack">
          <BookOpen />
          <h2>Free</h2>
          <b>₹0</b>
          <p>
            Classroom, study tools, modules, messaging and peer sessions. A live AI server still needs its own
            credentials.
          </p>
          <Link className="outline" to="/campus">
            Continue to campus
          </Link>
        </article>
        <article className="panel stack">
          <Star />
          <h2>Practice Pro</h2>
          <b>
            {cost(cycle)} / {cycle === 'annual' ? 'year' : 'month'} · test price
          </b>
          <p>
            See a Pro badge on your profile and export a personal study journal with check history, session totals
            and reflection prompts.
          </p>
          {active ? (
            <>
              <span className="chip">Practice Pro until {new Date(me.proUntil).toLocaleDateString()}</span>
              <Journal />
              <Confirm
                prompt="End practice access now? Your learning history stays intact."
                action={() => void send('checkout', null, reload)}
              >
                End practice Pro
              </Confirm>
            </>
          ) : (
            <Link className="primary" to={'/payment?cycle=' + cycle}>
              Try practice Pro
            </Link>
          )}
          {notice}
        </article>
      </div>
      {me && (
        <section className="panel stack">
          <h2>Practice receipts</h2>
          {!receipts.data ? (
            receipts.fallback
          ) : !receipts.data.length ? (
            <p>No practice checkouts yet.</p>
          ) : (
            receipts.data.map((r) => (
              <div className="row wrap spread" key={r.id}>
                <span>
                  {new Date(r.created).toLocaleString()} · {r.cycle} · {r.channel}
                </span>
                <b>Charged ₹0</b>
              </div>
            ))
          )}
        </section>
      )}
    </>
  )
}
export function Payment() {
  const { me, reload } = useDesk()
  const [query] = useSearchParams()
  const cycle = query.get('cycle') === 'annual' ? 'annual' : 'monthly'
  const { busy, notice, send } = useSend()
  const [receipt, save] = useState<Receipt>()
  if (!me) return <SignIn action="Sign in to try the zero-charge membership flow." />
  function checkout(channel: Receipt['channel']) {
    void send<Receipt>('checkout', { cycle, channel }, async (result) => {
      save(result)
      await reload()
    })
  }
  return (
    <>
      <Title title="Practice checkout" back={['/get-premium', 'Membership']} />
      <section className="panel stack">
        {receipt || me.proUntil > Date.now() ? (
          <>
            <h2>Practice Pro is active</h2>
            {receipt && (
              <>
                <b>Charged ₹0</b>
                <small>Practice reference · {receipt.id}</small>
              </>
            )}
            <Link className="link" to="/get-premium">
              View membership
            </Link>
          </>
        ) : (
          <>
            <h2>Practice Pro · {cycle}</h2>
            <p>
              Illustrative price · {cost(cycle)} for {cycle === 'annual' ? 365 : 30} days
            </p>
            <p className="caution">
              Amount due ₹0. No payment details required. The practice membership expires automatically.
            </p>
            <button className="primary" disabled={busy} onClick={() => checkout('practice')}>
              Complete practice checkout
            </button>
            <details>
              <summary>Optional Google Pay TEST</summary>
              <p className="mt-3">
                Loading this option contacts Google. The example gateway can only simulate a checkout. Use test
                details. The app ignores the returned payment data and records only the selected cycle and test
                option.
              </p>
              <TestPay cycle={cycle} complete={() => checkout('google-test')} />
            </details>
          </>
        )}
        {notice}
      </section>
    </>
  )
}
type Client = {
  isReadyToPay: (request: object) => Promise<{ result: boolean }>
  createButton: (options: { onClick: () => void }) => HTMLElement
  loadPaymentData: (request: object) => Promise<unknown>
}
type PayWindow = Window & {
  google?: { payments?: { api?: { PaymentsClient: new (opts: { environment: 'TEST' }) => Client } } }
}
function TestPay({ cycle, complete }: { cycle: Cycle; complete: () => void }) {
  const container = useRef<HTMLDivElement>(null)
  const [status, set] = useState('')
  async function load() {
    set('loading')
    try {
      if (!(window as PayWindow).google?.payments?.api) {
        await new Promise<void>((resolve, reject) => {
          const script = document.createElement('script')
          script.src = 'https://pay.google.com/gp/p/js/pay.js'
          const timer = setTimeout(() => reject(Error()), 10000)
          script.onload = () => {
            clearTimeout(timer)
            resolve()
          }
          script.onerror = () => {
            clearTimeout(timer)
            reject(Error())
          }
          document.head.appendChild(script)
        })
      }
      const sdk = (window as PayWindow).google?.payments?.api
      if (!sdk) throw Error()
      const client = new sdk.PaymentsClient({ environment: 'TEST' })
      const version = { apiVersion: 2, apiVersionMinor: 0 }
      const card = {
        type: 'CARD',
        parameters: {
          allowedAuthMethods: ['PAN_ONLY', 'CRYPTOGRAM_3DS'],
          allowedCardNetworks: ['VISA', 'MASTERCARD'],
        },
      }
      const supported = await client.isReadyToPay({ ...version, allowedPaymentMethods: [card] })
      if (!supported.result || !container.current) throw Error()
      const testMethod = {
        ...card,
        tokenizationSpecification: {
          type: 'PAYMENT_GATEWAY',
          parameters: { gateway: 'example', gatewayMerchantId: 'exampleGatewayMerchantId' },
        },
      }
      const payment = {
        ...version,
        allowedPaymentMethods: [testMethod],
        merchantInfo: { merchantName: 'CollabLearn Bharat TEST', merchantId: 'BCR2DN6TSXXXZ000' },
        transactionInfo: {
          countryCode: 'IN',
          currencyCode: 'INR',
          totalPriceStatus: 'FINAL',
          totalPrice: prices[cycle].toFixed(2),
        },
      }
      const button = client.createButton({
        onClick: () => {
          void client
            .loadPaymentData(payment)
            .then(() => {
              if (container.current) complete()
            })
            .catch(() => set('cancelled'))
        },
      })
      container.current.replaceChildren(button)
      set('ready')
    } catch {
      set('failed')
    }
  }
  return (
    <div className="stack mt-4">
      {status !== 'ready' && status !== 'cancelled' && (
        <button className="outline" disabled={status === 'loading'} onClick={() => void load()}>
          Load Google Pay TEST
        </button>
      )}
      <div ref={container} />
      {status === 'failed' && (
        <p role="alert">Google Pay TEST is unavailable on this device. Try the practice checkout above.</p>
      )}
      {status === 'cancelled' && <p role="alert">The test sheet did not complete. Nothing was charged.</p>}
    </div>
  )
}
