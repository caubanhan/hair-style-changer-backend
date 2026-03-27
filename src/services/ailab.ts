import { AppError } from "../middleware/errorHandler";

const SUBMIT_URL = "https://www.ailabapi.com/api/portrait/effects/hairstyle-editor-pro";
const STATUS_URL = "https://www.ailabapi.com/api/common/query-async-task-result";

type AilabSubmitResponse = {
  error_code: number;
  error_msg?: string;
  data?: {
    task_id?: string;
  };
};

type AilabStatusResponse = {
  error_code: number;
  error_msg?: string;
  error_detail?: string;
  data?: {
    task_status?: number;
    result_url?: string;
  };
};

type TaskResult = {
  status: "PENDING" | "SUCCESS" | "FAILED";
  imageUrl?: string;
  error?: string;
};

function getApiKey(): string {
  const apiKey = process.env.AILAB_API_KEY;
  if (!apiKey) {
    throw new AppError("AILAB_API_KEY is not configured", 500);
  }
  return apiKey;
}

async function parseJsonResponse<T>(response: Response, context: string): Promise<T> {
  try {
    return (await response.json()) as T;
  } catch {
    throw new AppError(`${context}: invalid JSON response from AILab`, 502);
  }
}

export async function submitHairstyleJob(imageBase64: string, hairstyleName: string): Promise<string> {
  try {
    const apiKey = getApiKey();
    const response = await fetch(SUBMIT_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "ailabapi-api-key": apiKey,
      },
      body: JSON.stringify({
        task_type: "async",
        input: {
          image_base64: imageBase64,
          hairstyle: hairstyleName,
        },
      }),
    });

    const payload = await parseJsonResponse<AilabSubmitResponse>(response, "submitHairstyleJob");

    if (!response.ok) {
      throw new AppError(`submitHairstyleJob: AILab HTTP ${response.status}`, response.status);
    }

    if (payload.error_code !== 0) {
      throw new AppError(payload.error_msg ?? "submitHairstyleJob: AILab returned an error", 502);
    }

    const taskId = payload.data?.task_id;
    if (!taskId) {
      throw new AppError("submitHairstyleJob: missing task_id in AILab response", 502);
    }

    return taskId;
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }

    const message = error instanceof Error ? error.message : "Unknown error";
    throw new AppError(`submitHairstyleJob failed: ${message}`, 500);
  }
}

export async function getTaskResult(taskId: string): Promise<TaskResult> {
  try {
    const apiKey = getApiKey();
    const response = await fetch(STATUS_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "ailabapi-api-key": apiKey,
      },
      body: JSON.stringify({ task_id: taskId }),
    });

    const payload = await parseJsonResponse<AilabStatusResponse>(response, "getTaskResult");

    if (!response.ok) {
      throw new AppError(`getTaskResult: AILab HTTP ${response.status}`, response.status);
    }

    if (payload.error_code !== 0) {
      throw new AppError(payload.error_msg ?? "getTaskResult: AILab returned an error", 502);
    }

    const taskStatus = payload.data?.task_status;

    if (taskStatus === 2) {
      return {
        status: "SUCCESS",
        imageUrl: payload.data?.result_url,
      };
    }

    if (taskStatus === 3) {
      return {
        status: "FAILED",
        error: payload.error_detail ?? payload.error_msg ?? "Unknown task failure",
      };
    }

    return {
      status: "PENDING",
    };
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }

    const message = error instanceof Error ? error.message : "Unknown error";
    throw new AppError(`getTaskResult failed: ${message}`, 500);
  }
}
