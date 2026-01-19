/**
 * Extract error message from various error types
 * @param err - Error object (can be Error, AxiosError, or any)
 * @param defaultMessage - Default message to return if error message cannot be extracted
 * @returns Error message string
 */
export function getErrorMessage(
  err: any,
  defaultMessage: string = "An error occurred"
): string {
  if (!err) {
    return defaultMessage;
  }

  // Handle AxiosError
  if (err.response) {
    const data = err.response.data;

    if (data?.message) {
      return data.message;
    }
    if (data?.error) {
      return data.error;
    }
    if (typeof data === "string" && data !== "") {
      return data;
    }
    return err.response.statusText || defaultMessage;
  }

  // Handle standard Error objects
  if (err.message) {
    console.log("message", err.message);

    return err.message;
  }

  // Handle string errors
  if (typeof err === "string") {
    console.log("string", err);

    return err;
  }

  return defaultMessage;
}
