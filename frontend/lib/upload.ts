import { refresh } from "@/lib/auth";// we import refresh 

const API_BASE_URL = "/api";

export class UploadError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}
//path without api
export function apiUpload<T = unknown>(
  path: string,
  formData: FormData,
  onProgress?: (percent: number) => void,
): Promise<T> {
  const send = () =>
    new Promise<T>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", `${API_BASE_URL}${path}`, true);
      xhr.withCredentials = true;

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) {
          onProgress?.(Math.round((event.loaded / event.total) * 100));
        }
      };

      xhr.onload = () => {
        let data: any = {};
        try {
          data = JSON.parse(xhr.responseText);
        } catch {}

        if (xhr.status >= 200 && xhr.status < 300) return resolve(data as T);

        const message = Array.isArray(data.message) ? data.message[0] : data.message;
        reject(new UploadError(xhr.status, message || `Upload failed (${xhr.status})`));
      };

      xhr.onerror = () => reject(new UploadError(0, "Network error during upload"));
      xhr.send(formData);
    });

  //on 401 for expired access token: refresh the cookies once, then retry once.
  return send().catch(async (error) => {
    if (error instanceof UploadError && error.status === 401 && (await refresh())) {
      return send();
    }
    throw error;
  });
}