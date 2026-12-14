import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { DISCOVERY_HALL_QUERY_KEY, discoveryError } from '../../lib/alpacaProtocol'
import { fetchDiscoveryReviewQueue, reviewDiscoveryApplication } from '../api'

const queueKey = ['admin', 'discovery-review']

export function DiscoveryReview() {
  const client = useQueryClient()
  const [message, setMessage] = useState('')
  const queue = useQuery({ queryKey: queueKey, queryFn: fetchDiscoveryReviewQueue })
  const review = useMutation({
    mutationFn: ({ applicant, approve }: { applicant: string; approve: boolean }) =>
      reviewDiscoveryApplication(applicant, approve),
    onMutate: () => { setMessage('') },
    onSuccess: ticket => { setMessage(ticket > 0 ? `Approved for ticket ${ticket}.` : 'Application declined.') },
    onSettled: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: queueKey }),
        client.invalidateQueries({ queryKey: DISCOVERY_HALL_QUERY_KEY }),
      ])
    },
  })

  return <section className="admin-card">
    <div className="admin-card__head">
      <h2>Discovery applications</h2>
      <button type="button" className="mc-btn mc-btn--small mc-btn--ghost" disabled={queue.isFetching || review.isPending} onClick={() => void queue.refetch()}>Refresh</button>
    </div>
    {queue.isPending && <p className="muted">Loading applications…</p>}
    {queue.isError && <p className="status status--error" role="alert">{discoveryError(queue.error)}</p>}
    {queue.data?.length === 0 && <p className="muted">No applications await review.</p>}
    {queue.data && queue.data.length > 0 && <ul className="admin-list">
      {queue.data.map(application => <li key={application.player_id} className="admin-list__item">
        <div>
          <strong>{application.display_name}</strong>
          <time className="muted" dateTime={application.submitted_at}>{new Date(application.submitted_at).toLocaleString()}</time>
        </div>
        <div className="admin-list__actions">
          <button type="button" className="mc-btn mc-btn--small" disabled={review.isPending} onClick={() => {
            if (window.confirm(`Publish ${application.display_name} in the Hall of Discovery?`)) {
              review.mutate({ applicant: application.player_id, approve: true })
            }
          }}>Approve</button>
          <button type="button" className="mc-btn mc-btn--small mc-btn--ghost" disabled={review.isPending} onClick={() => {
            if (window.confirm(`Decline the application from ${application.display_name}?`)) {
              review.mutate({ applicant: application.player_id, approve: false })
            }
          }}>Decline</button>
        </div>
      </li>)}
    </ul>}
    {message && <p className="status" role="status">{message}</p>}
    {review.isError && <p className="status status--error" role="alert">{discoveryError(review.error)}</p>}
  </section>
}
