import type { CoverPhoto } from '@/print/covers'

// Real photographs, cropped to a cover strip. Sources, photographers and
// licence are in src/assets/photos/CREDITS.md. No AI-generated pictures.
const files = import.meta.glob<string>('../assets/photos/*-cover.webp', {
  eager: true,
  query: '?url',
  import: 'default',
})

export const coverPhotoUrl = (photo: CoverPhoto): string =>
  files[`../assets/photos/${photo}-cover.webp`]
