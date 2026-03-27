import { Router } from "express";
import { z } from "zod";
import { getTaskResult, submitHairstyleJob } from "../services/ailab";

const hairstyleRouter = Router();

const submitSchema = z.object({
  imageBase64: z.string().min(100, "Invalid image data"),
  hairstyleName: z.string().min(1, "Hairstyle name required").max(100),
});

hairstyleRouter.post("/", async (req, res, next) => {
  try {
    const { imageBase64, hairstyleName } = submitSchema.parse(req.body);
    const taskId = await submitHairstyleJob(imageBase64, hairstyleName);

    res.status(202).json({
      taskId,
      message: "Job submitted successfully",
    });
  } catch (error) {
    next(error);
  }
});

hairstyleRouter.get("/status/:taskId", async (req, res, next) => {
  try {
    const taskId = typeof req.params.taskId === "string" ? req.params.taskId.trim() : "";
    if (!taskId) {
      res.status(400).json({ error: "taskId is required" });
      return;
    }

    const result = await getTaskResult(taskId);

    if (result.status === "SUCCESS") {
      res.status(200).json({
        status: "SUCCESS",
        imageUrl: result.imageUrl,
      });
      return;
    }

    if (result.status === "FAILED") {
      res.status(422).json({
        status: "FAILED",
        error: result.error ?? "Task failed",
      });
      return;
    }

    res.status(200).json({
      status: "PENDING",
      message: "Still processing...",
    });
  } catch (error) {
    next(error);
  }
});

export { hairstyleRouter };
