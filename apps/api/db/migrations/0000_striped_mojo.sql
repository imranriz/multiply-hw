CREATE TABLE `learned_rules` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`kind` text NOT NULL,
	`field` text,
	`phrase` text NOT NULL,
	`value` text NOT NULL,
	`times_applied` integer DEFAULT 0 NOT NULL,
	`times_confirmed` integer DEFAULT 0 NOT NULL,
	`times_overridden` integer DEFAULT 0 NOT NULL,
	`retired` integer DEFAULT false NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `rule_phrase_idx` ON `learned_rules` (`kind`,`field`,`phrase`);--> statement-breakpoint
CREATE TABLE `transactions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`customer_name` text NOT NULL,
	`amount_minor` integer NOT NULL,
	`currency` text NOT NULL,
	`region` text NOT NULL,
	`sales_rep` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `tx_region_idx` ON `transactions` (`region`,`created_at`);