import { currentSnapshot } from "../analytics/service";
import { publicProcedure, router } from "./trpc";

export const analyticsRouter = router({
  snapshot: publicProcedure.query(() => currentSnapshot()),
});