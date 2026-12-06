import { refresh } from "@/lib/auth";// we import refresh 

const API_BASE_URL = "/api";

const MAX_FILE_SIZE = 5 * 1024 * 1024;


const SUPPORTED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "application/pdf",
  "text/plain",
];


export const IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
];

// ormats allowed for chat attachments
export const CHAT_TYPES = SUPPORTED_TYPES;

interface UploadValidationOptions {
  allowedTypes?: readonly string[];
  maxFileSize?: number;
}


//validate inside FormData
function validateFiles(
  formData: FormData,
  options: UploadValidationOptions = {},
): string | null {
  const allowedTypes = options.allowedTypes ?? SUPPORTED_TYPES;
  const maxFileSize = options.maxFileSize ?? MAX_FILE_SIZE;

  const file = formData.get("files");

  if (file === null) {
    return null;
  }

  if (!(file instanceof File)) {
    return "Invalid file.";
  }

  if (file.size === 0) {
    return `${file.name} is empty.`;
  }

  if (file.size > maxFileSize) {
    return `${file.name} exceeds the 5MB limit.`;
  }

  if (!allowedTypes.includes(file.type)) {
    return `Unsupported file type: ${file.name}`;
  }

  return null;
}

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
  validation?: UploadValidationOptions,
): Promise<T> {

   const validationError = validateFiles(formData, validation);
    if (validationError) {
      return Promise.reject(new UploadError(400, validationError));
    }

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