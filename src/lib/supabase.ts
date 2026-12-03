import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { getStorageString } from './storage';

function getProcessEnv(name: string): string {
  try {
    const proc = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process;
    return proc?.env?.[name] ?? '';
  } catch {
    return '';
  }
}

function isValidHttpUrl(value: string): boolean {
  if (!value || value.includes('your-project')) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function sanitizeFileExtension(fileName: string): string {
  const parts = fileName.split('.');
  const rawExt = parts.length > 1 ? parts[parts.length - 1] : '';
  return rawExt.toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
}

// Retrieve from Vite environment variables or localStorage overrides (safe in SSR/private mode)
const getEnvSupabase = (): { url: string; key: string } => {
  const envUrl =
    (typeof import.meta !== 'undefined' && import.meta.env?.VITE_SUPABASE_URL) ||
    getProcessEnv('VITE_SUPABASE_URL') ||
    getStorageString('wham_supabase_url', '');
  const envKey =
    (typeof import.meta !== 'undefined' && import.meta.env?.VITE_SUPABASE_ANON_KEY) ||
    getProcessEnv('VITE_SUPABASE_ANON_KEY') ||
    getStorageString('wham_supabase_key', '');
  return { url: String(envUrl).trim(), key: String(envKey).trim() };
};

export const isDemoRequested = (): boolean => {
  if (typeof window === 'undefined') return false;
  try {
    const search = window.location.search.toLowerCase();
    const hash = window.location.hash.toLowerCase();
    return (
      search.includes('demo=true') ||
      search.includes('mode=demo') ||
      hash === '#demo' ||
      hash.startsWith('#demo&') ||
      hash.includes('demo=true') ||
      getStorageString('wham_force_demo') === 'true'
    );
  } catch {
    return false;
  }
};

const { url: envUrl, key: envKey } = getEnvSupabase();

const hasValidConfig = Boolean(
  !isDemoRequested() &&
  isValidHttpUrl(envUrl) &&
  envKey.length > 0
);

function initSupabaseClient(): SupabaseClient | null {
  if (!hasValidConfig) return null;
  try {
    return createClient(envUrl, envKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true
      }
    });
  } catch (err) {
    console.warn('Failed to initialize Supabase client, falling back to offline mode:', err);
    return null;
  }
}

export const supabase: SupabaseClient | null = initSupabaseClient();
export const isSupabaseConfigured: boolean = Boolean(supabase);

/**
 * Upload a compressed photo to the Supabase 'boulder-photos' bucket.
 * Falls back to returning base64 dataUrl in offline/demo mode.
 */
export async function uploadBoulderPhoto(
  file: File,
  dataUrlFallback: string,
  boulderId: string
): Promise<string> {
  if (!supabase || !isSupabaseConfigured) {
    // In demo/offline mode, return compressed dataUrl directly for immediate preview and persistence
    return dataUrlFallback;
  }

  try {
    const fileExt = sanitizeFileExtension(file.name);
    const fileName = `${boulderId}-${Date.now()}.${fileExt}`;
    const filePath = `boulders/${fileName}`;

    const { error: uploadError } = await supabase.storage
      .from('boulder-photos')
      .upload(filePath, file, {
        cacheControl: '3600',
        upsert: true,
        contentType: file.type || 'image/jpeg'
      });

    if (uploadError) {
      console.warn('Supabase storage upload error, falling back to data URL:', uploadError.message);
      return dataUrlFallback;
    }

    const { data } = supabase.storage
      .from('boulder-photos')
      .getPublicUrl(filePath);

    return data?.publicUrl || dataUrlFallback;
  } catch (err: unknown) {
    console.error('Photo upload exception:', err);
    return dataUrlFallback;
  }
}

/**
 * Upload a compressed photo of an entire gym area / wall sector.
 */
export async function uploadAreaPhoto(
  file: File,
  dataUrlFallback: string,
  areaId: string
): Promise<string> {
  if (!supabase || !isSupabaseConfigured) {
    return dataUrlFallback;
  }

  try {
    const cleanExt = sanitizeFileExtension(file.name);
    const fileName = `area-${areaId}-${Date.now()}.${cleanExt}`;
    const filePath = `areas/${fileName}`;

    const { error: uploadError } = await supabase.storage
      .from('boulder-photos')
      .upload(filePath, file, {
        cacheControl: '3600',
        upsert: true,
        contentType: file.type || 'image/jpeg'
      });

    if (uploadError) {
      console.error('Supabase storage upload error for area photo:', uploadError.message, uploadError);
      throw new Error('Failed to upload wall photo to storage. Please try again.');
    }

    const { data } = supabase.storage
      .from('boulder-photos')
      .getPublicUrl(filePath);

    if (!data?.publicUrl) {
      throw new Error('Failed to retrieve public URL for uploaded wall photo');
    }

    return data.publicUrl;
  } catch (err: unknown) {
    console.error('Area photo upload exception:', err);
    throw err instanceof Error ? err : new Error(String(err));
  }
}

/**
 * Remove photos from Supabase Storage by public URLs or file paths.
 */
export async function deleteStoragePhotos(urlsOrPaths: string[]): Promise<number> {
  if (!supabase || !isSupabaseConfigured || urlsOrPaths.length === 0) return 0;
  try {
    const pathsToDelete: string[] = urlsOrPaths
      .map((item) => {
        if (!item || item.startsWith('data:')) return '';
        let path = item;
        if (item.includes('/boulder-photos/')) {
          path = item.split('/boulder-photos/')[1] ?? '';
        }
        // Strip query string or hash fragments if present on public URLs
        const cleanPath = path.split(/[?#]/)[0];
        try {
          return decodeURIComponent(cleanPath);
        } catch {
          return cleanPath;
        }
      })
      .filter((p) => Boolean(p));

    if (pathsToDelete.length === 0) return 0;

    const { error } = await supabase.storage
      .from('boulder-photos')
      .remove(pathsToDelete);

    if (error) {
      console.warn('Failed to delete storage photos:', error.message);
      return 0;
    }
    return pathsToDelete.length;
  } catch (err: unknown) {
    console.error('Exception deleting storage photos:', err);
    return 0;
  }
}

/**
 * Race a promise against a timeout to prevent stalled network requests
 * from hanging the client or freezing modal saving states.
 */
export async function withTimeout<T = unknown>(
  promiseLike: PromiseLike<T> | T,
  timeoutMs = 7000,
  timeoutErrorMsg = 'Network request timed out'
): Promise<T> {
  let timeoutHandle: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timeoutHandle = setTimeout(() => {
      reject(new Error(timeoutErrorMsg));
    }, timeoutMs);
  });

  try {
    return await Promise.race([Promise.resolve(promiseLike), timeoutPromise]);
  } finally {
    if (timeoutHandle !== undefined) {
      clearTimeout(timeoutHandle);
    }
  }
}

/**
 * Fetches all rows from a PostgREST table query in pages of `pageSize` (default 1000)
 * so tables exceeding Supabase's default 1,000-row API cap (e.g. `attempts`, `boulders`)
 * are never silently truncated.
 *
 * Callers MUST pass a query with deterministic ordering (e.g. `.order('id', { ascending: true })`
 * as a final tie-breaker) so rows cannot shift across page boundaries.
 */
export async function fetchAllRows<T>(
  buildQuery: (
    from: number,
    to: number
  ) => PromiseLike<{ data: T[] | null; error: { message?: string } | null }>,
  pageSize = 1000
): Promise<{ data: T[] | null; error: { message?: string } | null }> {
  const allRows: T[] = [];
  let from = 0;

  while (true) {
    const to = from + pageSize - 1;
    const { data, error } = await buildQuery(from, to);
    if (error) {
      return { data: allRows.length > 0 ? allRows : null, error };
    }
    if (!Array.isArray(data) || data.length === 0) {
      break;
    }
    allRows.push(...data);
    if (data.length < pageSize) {
      break;
    }
    from += pageSize;
  }

  return { data: allRows, error: null };
}
