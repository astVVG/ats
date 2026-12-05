const failed = new WeakSet<object>();

/**
 * Remembers which errors came from downloading a screen. The error itself is
 * passed on untouched, so the console shows the original one.
 */
export function download<T>(request: Promise<T>): Promise<T> {
  return request.catch((error: unknown) => {
    if (error instanceof Object) {
      failed.add(error);
    }
    throw error;
  });
}

export function isDownloadError(error: unknown) {
  return error instanceof Object && failed.has(error);
}
