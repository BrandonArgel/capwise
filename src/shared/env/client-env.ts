import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";

createEnv({
  client: {
    NEXT_PUBLIC_APP_URL: z.url(),
  },
  runtimeEnv: {
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
  },
  emptyStringAsUndefined: true,
  skipValidation:
    process.env.NODE_ENV === "test" || Boolean(process.env.SKIP_ENV_VALIDATION),
});
