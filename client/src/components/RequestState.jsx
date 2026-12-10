export default function RequestState({ state, label }) {
  if (state.status === 'success') return null
  return <span className="request-state" role="status">{state.status === 'error'
    ? <>{label}: {state.message} <button onClick={state.retry}>Retry</button></>
    : <>Loading {label.toLowerCase()}…</>}</span>
}
