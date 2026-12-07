// Shows the server's error message and, for a 400 validation response, the
// list of details (one message per failing field). Text only, never HTML.
export default function ErrorMessage({ error, className = 'form-error' }) {
  if (!error) return null;
  const details = Array.isArray(error.details) ? error.details : [];
  return (
    <div className={className} role="alert">
      <p>{error.message}</p>
      {details.length > 0 && (
        <ul>
          {details.map((detail) => (
            <li key={detail}>{detail}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
