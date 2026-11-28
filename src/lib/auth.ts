import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { admin } from "better-auth/plugins";
import { nextCookies } from "better-auth/next-js";
import { MongoClient } from "mongodb";

import { createAccessControl } from "better-auth/plugins/access";
import { adminAc, defaultStatements } from "better-auth/plugins/admin/access";

const ac = createAccessControl(defaultStatements);
const viewer = ac.newRole({});
const adminRole = ac.newRole({ ...adminAc.statements });
const superadmin = ac.newRole({ ...adminAc.statements });

const uri = process.env.MONGODB_URI;
if (!uri && process.env.NODE_ENV === "production") {
  throw new Error(
    "MONGODB_URI is not set. Add it to your environment (Vercel: Project Settings > Environment Variables).",
  );
}

// Reuse one client per server instance. A small pool keeps serverless deployments (Vercel)
// from exhausting the Atlas connection limit when many instances spin up.
const g = globalThis as unknown as { _authMongo?: MongoClient };
const client = (g._authMongo ??= new MongoClient(uri ?? "mongodb://localhost:27017/ims", {
  maxPoolSize: 5,
  serverSelectionTimeoutMS: 15_000,
}));
const db = client.db();

// Public URL of the app. On Vercel the production URL is detected automatically; set
// BETTER_AUTH_URL only for local development or a custom domain.
const productionHost = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const baseURL = process.env.BETTER_AUTH_URL || (productionHost ? `https://${productionHost}` : undefined);

// Preview deployments get their own URLs; allow them (and the custom domain) to sign in.
const trustedOrigins = [baseURL, process.env.VERCEL_URL, process.env.VERCEL_BRANCH_URL]
  .filter((o): o is string => !!o)
  .map((o) => (o.startsWith("http") ? o : `https://${o}`));

export const auth = betterAuth({
  baseURL,
  trustedOrigins,
  database: mongodbAdapter(db),
  // Rate limiting is on in production. Store counters in MongoDB so the limits hold across
  // serverless instances (the default in-memory store is per instance).
  rateLimit: { storage: "database" },
  emailAndPassword: {
    enabled: true,
    // Accounts are created by a superadmin only (see actions.ts: createUserAction)
    disableSignUp: true,
    minPasswordLength: 8,
  },
  plugins: [
    // Roles: viewer (default) | admin | superadmin. App-level authorisation is enforced in
    // src/lib/session.ts; the plugin gives us the `role` column and server-side user management.
    admin({
      ac,
      roles: { viewer, admin: adminRole, superadmin },
      defaultRole: "viewer",
      adminRoles: ["admin", "superadmin"],
    }),
    nextCookies(),
  ],
});
