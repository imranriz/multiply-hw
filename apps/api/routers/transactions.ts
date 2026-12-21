import { NewTransactionSchema, TransactionFiltersSchema } from "@multiply/shared";
import { createTransaction, listTransactions } from "../transactions/service";
import { publicProcedure, router } from "./trpc";

export const transactionsRouter = router({
	create: publicProcedure
		.input(NewTransactionSchema)
		.mutation(({ input }) => createTransaction(input)),
	list: publicProcedure
		.input(TransactionFiltersSchema)
		.query(({ input }) => listTransactions(input)),
});
