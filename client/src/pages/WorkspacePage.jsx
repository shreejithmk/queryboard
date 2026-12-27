import { Link, useParams } from 'react-router-dom'

export default function WorkspacePage() {
  const { id } = useParams()

  return (
    <div className="card">
      <h1>Workspace {id}</h1>
      <p className="subtitle">The SQL editor arrives on Day 18.</p>
      <p className="footer">
        <Link to="/dashboard">Back to workspaces</Link>
      </p>
    </div>
  )
}