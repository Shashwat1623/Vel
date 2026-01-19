import { useParams } from "react-router-dom"

export default function IframePage() {
  const { agentId } = useParams()

  const iframeUrl = `http://localhost:3000/embed?agentId=${agentId}&apiKey=67a82a89-5ba4-476d-b56b-b496b6cbfaa4`

  return (
    <iframe
      src={iframeUrl}
      allow="clipboard-write"
      style={{
        position: 'fixed',
        inset: 0,
        width: '100vw',
        height: '100vh',
        border: 'none',
      }}
      onLoad={(e) => {
        const iframe = e.currentTarget
        iframe.contentWindow?.postMessage(
          {
            type: 'PARENT_ORIGIN',
            origin: window.location.origin
          },
          '*'
        )
      }}
    />
  )
}
