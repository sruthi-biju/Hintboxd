import React, { useRef, useState } from 'react';
import { Star } from 'lucide-react';
import { generateIdempotencyKey, postResults } from '../lib/client-utils.js';

export function QuizFeedback() {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState('');
  const request = useRef(null);

  const sendFeedback = async (event) => {
    event.preventDefault();
    if (!rating || status === 'sending') return;
    request.current ??= {
      action: 'feedback',
      idempotencyKey: generateIdempotencyKey(),
      rating,
      comment: comment.trim(),
    };
    setStatus('sending');
    setError('');
    try {
      const response = await postResults(request.current, { credentials: 'omit' });
      if (!response?.ok) throw new Error();
      setStatus('sent');
    } catch (err) {
      setStatus('retry');
      setError(err.status === 429 ? err.message : 'Feedback couldn’t be sent. You can try again.');
    }
  };

  return (
    <section className="qp-feedback" aria-labelledby="qp-feedback-heading">
      <h2 id="qp-feedback-heading">How was the quiz?</h2>
      {status === 'sent' ? (
        <p role="status">Thanks for your feedback!</p>
      ) : (
        <form onSubmit={sendFeedback}>
          <p>Optional feedback goes to the QuizPop! team. Your score and choices stay separate.</p>
          <fieldset className="qp-rating" disabled={status !== 'idle'}>
            <legend className="qp-feedback-label">Rate your experience</legend>
            <div className="qp-stars">
              {[1, 2, 3, 4, 5].map((value) => (
                <label key={value}>
                  <input
                    type="radio"
                    name="quiz-rating"
                    value={value}
                    checked={rating === value}
                    onChange={() => setRating(value)}
                    aria-label={`${value} ${value === 1 ? 'star' : 'stars'}`}
                  />
                  <Star size={24} fill={rating >= value ? 'currentColor' : 'none'} aria-hidden="true" />
                </label>
              ))}
            </div>
          </fieldset>
          {rating > 0 && (
            <label className="qp-feedback-label">
              Comment (optional)
              <textarea
                value={comment}
                onChange={(event) => setComment(event.target.value)}
                maxLength={500}
                rows={2}
                readOnly={status !== 'idle'}
                placeholder="What worked, or what could be better?"
                aria-describedby="qp-feedback-comment-hint"
              />
              <span id="qp-feedback-comment-hint">Please leave out names and contact details.</span>
            </label>
          )}
          <button type="submit" className="qp-btn white" disabled={!rating || status === 'sending'}>
            {status === 'sending' ? 'Sending…' : status === 'retry' ? 'Retry feedback' : 'Send feedback'}
          </button>
          {error && <p role="alert">{error}</p>}
        </form>
      )}
    </section>
  );
}
