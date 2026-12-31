CREATE TABLE `workspaces` (
	`owner` text PRIMARY KEY NOT NULL,
	`version` integer NOT NULL,
	`updated` integer NOT NULL,
	`payload` text NOT NULL
);
