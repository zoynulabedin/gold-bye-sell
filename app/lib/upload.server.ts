import { writeFile, mkdir } from "fs/promises";
import { join } from "path";
import { randomBytes } from "crypto";
import { generateSecureFilename } from "~/lib/security.server";

const UPLOAD_DIR = process.env.UPLOAD_DIR || "./uploads";
const MAX_FILE_SIZE = parseInt(process.env.MAX_FILE_SIZE || "5242880"); // 5MB default

// Allowed file types
const ALLOWED_IMAGE_TYPES = [
  "image/jpeg",
  "image/jpg", 
  "image/png",
  "image/gif",
  "image/webp"
];

const ALLOWED_DOCUMENT_TYPES = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain"
];

export interface UploadResult {
  success: boolean;
  fileUrl?: string;
  fileName?: string;
  error?: string;
}

export async function uploadFile(
  file: File,
  folder: "chat" | "products" | "kyc" = "chat"
): Promise<UploadResult> {
  try {
    // Validate file size
    if (file.size > MAX_FILE_SIZE) {
      return {
        success: false,
        error: `File size exceeds ${MAX_FILE_SIZE / 1024 / 1024}MB limit`
      };
    }

    // Validate file type
    const isImage = ALLOWED_IMAGE_TYPES.includes(file.type);
    const isDocument = ALLOWED_DOCUMENT_TYPES.includes(file.type);
    
    if (!isImage && !isDocument) {
      return {
        success: false,
        error: "File type not allowed. Please upload images (JPEG, PNG, GIF, WebP) or documents (PDF, DOC, DOCX, TXT)"
      };
    }

    // Create upload directory if it doesn't exist
    const uploadPath = join(UPLOAD_DIR, folder);
    await mkdir(uploadPath, { recursive: true });

    // Generate secure filename
    const fileExtension = file.name.split('.').pop() || '';
    const secureFileName = generateSecureFilename(file.name, fileExtension);
    const filePath = join(uploadPath, secureFileName);

    // Convert File to Buffer
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // Write file to disk
    await writeFile(filePath, buffer);

    // Return the file URL (relative to public directory)
    const fileUrl = `/uploads/${folder}/${secureFileName}`;

    return {
      success: true,
      fileUrl,
      fileName: file.name
    };
  } catch (error) {
    console.error("File upload error:", error);
    return {
      success: false,
      error: "Failed to upload file. Please try again."
    };
  }
}

export async function uploadMultipleFiles(
  files: File[],
  folder: "chat" | "products" | "kyc" = "chat"
): Promise<UploadResult[]> {
  const results = await Promise.all(
    files.map(file => uploadFile(file, folder))
  );
  return results;
}

export function validateFileType(file: File): { isValid: boolean; type: "image" | "document" | "unknown" } {
  if (ALLOWED_IMAGE_TYPES.includes(file.type)) {
    return { isValid: true, type: "image" };
  }
  
  if (ALLOWED_DOCUMENT_TYPES.includes(file.type)) {
    return { isValid: true, type: "document" };
  }
  
  return { isValid: false, type: "unknown" };
}

export function formatFileSize(bytes: number): string {
  if (bytes === 0) return "0 Bytes";
  
  const k = 1024;
  const sizes = ["Bytes", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
}

// Utility to get file icon based on type
export function getFileIcon(fileType: string): string {
  if (ALLOWED_IMAGE_TYPES.includes(fileType)) {
    return "🖼️";
  }
  
  switch (fileType) {
    case "application/pdf":
      return "📄";
    case "application/msword":
    case "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
      return "📝";
    case "text/plain":
      return "📃";
    default:
      return "📎";
  }
}