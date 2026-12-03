import { useEffect, useRef, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { useQueryClient } from '@tanstack/react-query'
import { DISCOVERY_HALL_QUERY_KEY, discoveryError, redeemDiscoveryClaim } from '../lib/alpacaProtocol'

export function DiscoveryRegistration({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient()
  const dialog = useRef<HTMLDialogElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [ticket, setTicket] = useState<number>()

  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])

  async function register(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    setError('')
    setBusy(true)
    try {
      setTicket(await redeemDiscoveryClaim(String(fields.get('token')), String(fields.get('name'))))
      void queryClient.invalidateQueries({ queryKey: DISCOVERY_HALL_QUERY_KEY })
    } catch (problem) {
      setError(discoveryError(problem))
    } finally {
      setBusy(false)
    }
  }

  return createPortal(
    <dialog
      className="protocol protocol--chamber"
      ref={dialog}
      aria-labelledby="discovery-registration"
      onCancel={event => { event.preventDefault(); onClose() }}
      onKeyDown={event => event.stopPropagation()}
    >
      <div className="protocol__content">
        <button type="button" className="protocol__close" onClick={onClose} aria-label="Close">×</button>
        <p className="protocol__mark">Deep Dark</p>
        <h2 id="discovery-registration">Discovery Tickets</h2>
        <p className="protocol__caption">Limited edition · 10 tickets</p>
        {ticket ? (
          <p className="protocol__receipt" role="status">Ticket {String(ticket).padStart(2, '0')} / 10<br />Your name now echoes in the Hall of Discovery.</p>
        ) : (
          <form onSubmit={register}>
            <label>Claim token
              <input name="token" maxLength={36} required spellCheck={false} autoComplete="off" />
            </label>
            <label>Display name
              <input name="name" required />
            </label>
            <p className="protocol__caption">This name will appear in the credits.</p>
            <button disabled={busy}>{busy ? 'Listening…' : 'Seal the record'}</button>
            {error && <p className="protocol__error" role="alert">{error}</p>}
          </form>
        )}
      </div>
    </dialog>,
    document.body,
  )
}
