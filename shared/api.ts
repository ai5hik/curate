/**
 * Shared code between client and server
 * Useful to share types between client and server
 * and/or small pure JS functions that can be used on both client and server
 */

/**
 * Example response type for /api/demo
 */
export interface DemoResponse {
  message: string;
}

// Uploads API types
export interface UploadItem {
  name: string;
  url: string;
  size: number;
  modifiedAt: string; // ISO
  createdAt: string; // ISO
}

export interface UploadsListResponse {
  items: UploadItem[];
}
