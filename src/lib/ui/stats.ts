export function countWords(text: string): number {
  const words = text.trim().split(/\s+/).filter((w) => w.length > 0);
  return words.length;
}

const WPM = 200;

export function readingTime(text: string): string {
  const words = countWords(text);
  if (words === 0) return '< 1 min';
  const minutes = Math.ceil(words / WPM);
  return minutes <= 1 ? '< 1 min' : `${minutes} min`;
}
