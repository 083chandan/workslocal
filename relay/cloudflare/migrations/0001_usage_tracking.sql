CREATE TABLE `tunnel_sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text,
	`subdomain` text NOT NULL,
	`domain` text NOT NULL,
	`is_persistent` integer NOT NULL,
	`client_version` text NOT NULL,
	`created_at` text NOT NULL,
	`closed_at` text,
	`close_reason` text,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `tunnel_sessions_created_at_idx` ON `tunnel_sessions` (`created_at`);