import type { User } from './types';

/**
 * Strips the plaintext password field from a User object before serializing
 * across HTTP API routes or Server Component SSR props.
 */
export function sanitizeUserForTransport(user: User): User {
  return {
    ...user,
    password: '',
  };
}

export function sanitizeUsersForTransport(users: User[]): User[] {
  return users.map(sanitizeUserForTransport);
}

/**
 * Validates that an image URL can be safely passed to Next.js <Image> without
 * throwing a runtime hostname/parse error or permitting unsafe URL schemes.
 */
export function isSafeNextImageSrc(src: string | null | undefined): boolean {
  if (!src) return false;
  const trimmed = src.trim();
  if (!trimmed) return false;

  // Local workspace public assets (e.g., /images/..., /assets/...)
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return true;
  }

  // Inline uploaded image data URLs (strictly raster image MIME types, never SVG/HTML)
  if (/^data:image\/(png|jpe?g|webp|gif|avif);base64,[a-zA-Z0-9+/=]+$/i.test(trimmed)) {
    return true;
  }

  // Configured Next.js remotePatterns allowlist
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' && parsed.hostname === 'picsum.photos';
  } catch {
    return false;
  }
}
