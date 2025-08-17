import type { Route } from './+types/api.upload';
import { requireUser } from "~/lib/auth.server";
import { uploadFile, validateFileType } from "~/lib/upload.server";
import { validateFileUpload } from "~/lib/security.server";

export async function action({ request }: Route.ActionArgs) {
  try {
    // Require authentication
    const user = await requireUser(request);

    // Check if request is multipart/form-data
    const contentType = request.headers.get("content-type");
    if (!contentType?.includes("multipart/form-data")) {
      return Response.json(
        { error: "Invalid content type. Expected multipart/form-data" },
        { status: 400 }
      );
    }

    // Parse form data
    const formData = await request.formData();
    const file = formData.get("file") as File;
    const folder = (formData.get("folder") as string) || "chat";

    if (!file) {
      return Response.json(
        { error: "No file provided" },
        { status: 400 }
      );
    }

    // Validate file
    const fileValidation = validateFileUpload(file);
    if (!fileValidation.isValid) {
      return Response.json(
        { error: fileValidation.error },
        { status: 400 }
      );
    }

    // Additional file type validation
    const typeValidation = validateFileType(file);
    if (!typeValidation.isValid) {
      return Response.json(
        { error: "File type not allowed" },
        { status: 400 }
      );
    }

    // Validate folder parameter
    const allowedFolders = ["chat", "products", "kyc"];
    if (!allowedFolders.includes(folder)) {
      return Response.json(
        { error: "Invalid folder specified" },
        { status: 400 }
      );
    }

    // Upload file
    const uploadResult = await uploadFile(file, folder as "chat" | "products" | "kyc");

    if (!uploadResult.success) {
      return Response.json(
        { error: uploadResult.error },
        { status: 500 }
      );
    }

    return Response.json({
      success: true,
      fileUrl: uploadResult.fileUrl,
      fileName: uploadResult.fileName,
      fileType: typeValidation.type
    });
  } catch (error) {
    console.error("Upload API error:", error);
    return Response.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

// Handle OPTIONS request for CORS
export async function loader() {
  return Response.json(
    { error: "Method not allowed" },
    { status: 405 }
  );
}