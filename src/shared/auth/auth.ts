import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { bearer } from "better-auth/plugins";
import { db } from "@/shared/db";
import * as authSchema from "@/shared/db/schema/auth";
import { serverEnv } from "@/shared/env/server-env";
import { routing } from "@/shared/i18n/routing";

const socialProviders = {
  ...(serverEnv.GITHUB_CLIENT_ID && serverEnv.GITHUB_CLIENT_SECRET
    ? {
        github: {
          clientId: serverEnv.GITHUB_CLIENT_ID,
          clientSecret: serverEnv.GITHUB_CLIENT_SECRET,
        },
      }
    : {}),
  ...(serverEnv.GOOGLE_CLIENT_ID && serverEnv.GOOGLE_CLIENT_SECRET
    ? {
        google: {
          clientId: serverEnv.GOOGLE_CLIENT_ID,
          clientSecret: serverEnv.GOOGLE_CLIENT_SECRET,
        },
      }
    : {}),
  ...(serverEnv.FACEBOOK_CLIENT_ID && serverEnv.FACEBOOK_CLIENT_SECRET
    ? {
        facebook: {
          clientId: serverEnv.FACEBOOK_CLIENT_ID,
          clientSecret: serverEnv.FACEBOOK_CLIENT_SECRET,
        },
      }
    : {}),
  // ...(serverEnv.FACEBOOK_CLIENT_ID && serverEnv.FACEBOOK_CLIENT_SECRET
  //   ? {
  //       facebook: {
  //         clientId: serverEnv.FACEBOOK_CLIENT_ID,
  //         clientSecret: serverEnv.FACEBOOK_CLIENT_SECRET,
  //       },
  //     }
  //   : {}),
  // ...(serverEnv.APPLE_CLIENT_ID && serverEnv.APPLE_CLIENT_SECRET
  //   ? {
  //       apple: {
  //         clientId: serverEnv.APPLE_CLIENT_ID,
  //         clientSecret: serverEnv.APPLE_CLIENT_SECRET,
  //       },
  //     }
  //   : {}),
};

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: authSchema,
  }),
  emailAndPassword: {
    enabled: true,
  },
  socialProviders,
  user: {
    additionalFields: {
      locale: {
        type: "string",
        required: true,
        defaultValue: routing.defaultLocale,
        input: false,
      },
      baseCurrency: {
        type: "string",
        required: true,
        defaultValue: "MXN",
        input: false,
      },
      budgetCycleStartDay: {
        type: "number",
        required: true,
        defaultValue: 1,
        input: false,
      },
      theme: {
        type: "string",
        required: true,
        defaultValue: "system",
        input: false,
      },
    },
  },
  plugins: [bearer(), nextCookies()],
});
