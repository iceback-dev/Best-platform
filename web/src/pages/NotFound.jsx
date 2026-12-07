import { Link } from 'react-router-dom';
import { Wordmark } from '../components/Icons';

export default function NotFound() {
  return (
    <div className="container" style={{ padding: '5rem 0', textAlign: 'center' }}>
      <div style={{ display: 'grid', placeItems: 'center', marginBottom: '1.4rem' }}><Wordmark size={44} /></div>
      <h1 style={{ fontSize: '3rem' }}>404</h1>
      <p className="lead" style={{ margin: '0.6rem auto 1.6rem' }}>
        We could not find that page. It may have moved, or the link may be wrong.
      </p>
      <div className="row-wrap" style={{ justifyContent: 'center' }}>
        <Link to="/" className="btn btn-primary">Back to home</Link>
        <Link to="/divisions" className="btn btn-ghost">Browse divisions</Link>
      </div>
    </div>
  );
}
