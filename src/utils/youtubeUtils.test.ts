import { describe, expect, it } from 'vitest';
import { extractYouTubeId } from './youtubeUtils';

describe('la chiave di un video YouTube', () => {
  it.each([
    'dQw4w9WgXcQ',
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    'https://www.youtube.com/watch?app=desktop&v=dQw4w9WgXcQ&t=12s',
    'https://m.youtube.com/watch?v=dQw4w9WgXcQ',
    'https://youtu.be/dQw4w9WgXcQ?si=abc',
    'https://www.youtube.com/embed/dQw4w9WgXcQ',
    'https://www.youtube.com/shorts/dQw4w9WgXcQ?feature=share',
    'https://www.youtube.com/live/dQw4w9WgXcQ',
  ])('%s', link => expect(extractYouTubeId(link)).toBe('dQw4w9WgXcQ'));

  it.each(['', 'https://vimeo.com/123456789', 'https://www.youtube.com/@mubi'])('non è un video: «%s»', link => {
    expect(extractYouTubeId(link)).toBeNull();
  });
});
