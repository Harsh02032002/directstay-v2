export async function resolveStoredCheckInPhoto(
  dataUri: string,
  savedAuthoritatively: boolean,
): Promise<string> {
  if (!savedAuthoritatively || dataUri.length <= 2048 || !dataUri.startsWith('data:')) return dataUri;

  try {
    // The media endpoint addresses blobs by SHA-1 of the complete data URI.
    // Check existence so a failed offload or an older backend never leaves a broken profile photo.
    const digest = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(dataUri));
    const hash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
    const url = `/api/media/${hash}`;
    const response = await fetch(url, { method: 'HEAD', redirect: 'error' });
    if (response.ok && response.headers.get('Content-Type') === dataUri.slice(5, dataUri.indexOf(';'))) {
      return url;
    }
  } catch {
    // Keep the original proof when the media endpoint or Web Crypto is unavailable.
  }
  return dataUri;
}
