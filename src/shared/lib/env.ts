import { z } from "zod";

export interface Env {
  NODE_ENV: "development" | "test" | "production";
  PORT: number;
  NEXT_PUBLIC_APP_URL?: string;
}

type NodeEnv = "development" | "test" | "production";

const serverSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  PORT: z.coerce.number().default(3000),
});

const clientSchema = z.object({
  NEXT_PUBLIC_APP_URL: z.url().optional(),
});

const isServer = typeof window === "undefined";

const getNodeEnv = (): NodeEnv => {
  if (process.env.NODE_ENV === "production") {
    return "production";
  }
  if (process.env.NODE_ENV === "test") {
    return "test";
  }
  return "development";
};

const createEnv = (): Env => {
  if (isServer) {
    const combinedSchema = serverSchema.extend(clientSchema.shape);
    const result = combinedSchema.safeParse(process.env);

    if (!result.success) {
      console.error(
        "Invalid server environment variables:",
        z.treeifyError(result.error),
      );
      throw new Error("Invalid server environment variables");
    }

    return {
      NODE_ENV: result.data.NODE_ENV,
      PORT: result.data.PORT,
      NEXT_PUBLIC_APP_URL: result.data.NEXT_PUBLIC_APP_URL,
    };
  }

  const result = clientSchema.safeParse({
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
  });

  if (!result.success) {
    console.error(
      "Invalid client environment variables:",
      z.treeifyError(result.error),
    );
    throw new Error("Invalid client environment variables");
  }

  return {
    NODE_ENV: getNodeEnv(),
    PORT: 3000,
    NEXT_PUBLIC_APP_URL: result.data.NEXT_PUBLIC_APP_URL,
  };
};

export const env: Env = createEnv();
