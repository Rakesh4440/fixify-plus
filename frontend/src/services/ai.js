import { api } from './api.js';

// All AI calls go through the backend — the Gemini API key never reaches the browser.

let statusPromise;
export function getAIStatus() {
  statusPromise ||= api('/ai/status', { token: null }).catch(() => ({ enabled: false }));
  return statusPromise;
}

export function smartSearch(query) {
  return api('/ai/smart-search', { method: 'POST', body: { query } });
}

export function askAssistant(messages, city) {
  return api('/ai/assistant', { method: 'POST', body: { messages, ...(city ? { city } : {}) } });
}

export function writeListing(input) {
  return api('/ai/listing-description', { method: 'POST', body: input });
}

export function getReviewSummary(listingId) {
  return api(`/ai/listings/${listingId}/review-summary`);
}

export function suggestReplies(conversationId) {
  return api('/ai/chat-replies', { method: 'POST', body: { conversationId } });
}
