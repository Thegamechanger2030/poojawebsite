const BOOKMARKS_KEY = 'maa-rajrajeshwari-library-bookmarks';

export function readLibraryBookmarks() {
  const savedValue = window.localStorage.getItem(BOOKMARKS_KEY);
  if (!savedValue) return [];

  const bookmarks = JSON.parse(savedValue);
  if (!Array.isArray(bookmarks)) {
    throw new Error('Saved library items could not be read. Clear this browser’s saved library data and try again.');
  }

  return bookmarks.filter(item => (
    item
    && typeof item.slug === 'string'
    && typeof item.title === 'string'
    && typeof item.category === 'string'
  ));
}

export function writeLibraryBookmarks(bookmarks) {
  window.localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(bookmarks));
}

export async function copyLibraryText(text) {
  if (!navigator.clipboard?.writeText) {
    throw new Error('Copy is not supported by this browser. You can select and copy the text instead.');
  }

  await navigator.clipboard.writeText(text);
}

export function createLibraryShareText(title, text, pageUrl) {
  return `${title}\n\n${text}\n\nMaa Rajrajeshwari Pooja: ${pageUrl}`;
}
