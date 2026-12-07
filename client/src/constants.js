// Same list as the server's Book model (the server stays the source of truth).
export const GENRES = ['fiction', 'non-fiction', 'science', 'history', 'fantasy', 'other'];

export const INITIAL_FILTERS = { q: '', genre: '', read: '', author: '', tag: '', sort: '', order: 'asc' };

// Books per page (the server allows 1 to 50).
export const PAGE_SIZE = 5;
